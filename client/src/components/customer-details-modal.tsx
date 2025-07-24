import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import MeetingDetailsModal from "./meeting-details-modal";
import { 
  Users, 
  Mail, 
  Phone, 
  Building2, 
  Tag, 
  Calendar,
  Clock,
  Video,
  ExternalLink,
  LinkIcon,
  Zap,
  Filter,
  X,
  Brain,
  TrendingUp,
  Target,
  CheckCircle,
  FileText,
  AlertCircle,
  Copy,
  BarChart3
} from "lucide-react";

interface GHLCustomer {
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

interface Meeting {
  id: number;
  title: string;
  startTime: string;
  duration: number;
  participants: any[];
  zoomMeetingId?: string;
}

interface MeetingLink {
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
}

interface SalesAnalysisResult {
  currentChallenges: {
    challenges: string[];
    confidenceScore: number;
    keyQuotes: string[];
  };
  companyValues: {
    values: string[];
    confidenceScore: number;
    keyQuotes: string[];
  };
  roleSpecifications: {
    coreOutcomes: string[];
    kpis: string[];
    reportingStructure: string;
    communicationCadence: string;
    growthPath: string;
    confidenceScore: number;
    keyQuotes: string[];
  };
  jobDescription: {
    positionTitle: string;
    companyContext: string;
    primaryResponsibilities: string[];
    requiredQualifications: string[];
    preferredQualifications: string[];
    performanceExpectations: string[];
    confidenceScore: number;
    keyQuotes: string[];
  };
  talentProfile: {
    technicalSkills: Array<{skill: string; proficiencyLevel: string}>;
    industryExperience: string[];
    personalityTraits: string[];
    workStylePreferences: string[];
    learningAgilityRequirements: string[];
    confidenceScore: number;
    keyQuotes: string[];
  };
  overallConfidence: number;
  missingInformation: string[];
}

interface AnalysisData {
  meetingId: number;
  meetingTitle: string;
  meetingDate: string;
  analysisId: number;
  overallConfidence: number;
  analysisData: SalesAnalysisResult;
}

interface CustomerDetailsModalProps {
  customer: GHLCustomer | null;
  isOpen: boolean;
  onClose: () => void;
}

// AI Analysis Tab Component
function AIAnalysisTab({ customer, meetingLinks, onClose }: {
  customer: GHLCustomer;
  meetingLinks: MeetingLink[];
  onClose: () => void;
}) {
  const [selectedMeetingId, setSelectedMeetingId] = useState<number | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Filter TradieVA Strategy Session meetings
  const tradievaStrategyMeetings = meetingLinks.filter(meetingLink =>
    meetingLink.meeting.title.toLowerCase().includes('tradieva') &&
    meetingLink.meeting.title.toLowerCase().includes('strategy')
  );

  // Start analysis mutation
  const startAnalysisMutation = useMutation({
    mutationFn: async (meetingId: number) => {
      setIsAnalyzing(true);
      return await apiRequest(`/api/sales-analysis/meetings/${meetingId}/analyze`, {
        method: 'POST'
      });
    },
    onSuccess: (result) => {
      toast({
        title: "Analysis Started",
        description: "Sales analysis is now running for the selected meeting. You'll see results shortly.",
      });
      // Invalidate analyses cache to refetch updated data
      queryClient.invalidateQueries({ queryKey: [`/api/ghl/customers/${customer.id}/analyses`] });
      setIsAnalyzing(false);
    },
    onError: (error) => {
      toast({
        title: "Analysis Failed",
        description: error instanceof Error ? error.message : "Failed to start analysis",
        variant: "destructive",
      });
      setIsAnalyzing(false);
    }
  });

  const handleStartAnalysis = (meetingId: number) => {
    setSelectedMeetingId(meetingId);
    startAnalysisMutation.mutate(meetingId);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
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

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center space-x-2">
          <Target className="h-5 w-5 text-blue-600" />
          <span>TradieVA Strategy Session Analysis</span>
        </CardTitle>
        <p className="text-sm text-gray-600">
          Run AI-powered sales analysis on TradieVA Strategy Session meetings to extract insights, 
          identify opportunities, and understand customer needs.
        </p>
      </CardHeader>
      <CardContent>
        {tradievaStrategyMeetings.length === 0 ? (
          <div className="text-center py-8">
            <Target className="h-12 w-12 mx-auto mb-4 text-gray-400" />
            <h3 className="text-lg font-medium mb-2">No TradieVA Strategy Sessions Found</h3>
            <p className="text-gray-600 mb-4">
              This customer hasn't participated in any TradieVA Strategy Session meetings yet.
            </p>
            <Badge variant="outline" className="text-xs">
              <Filter className="h-3 w-3 mr-1" />
              Looking for meetings with "TradieVA" and "Strategy" in the title
            </Badge>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-medium">
                Available TradieVA Strategy Sessions ({tradievaStrategyMeetings.length})
              </h4>
              <Badge variant="secondary" className="text-xs">
                <Brain className="h-3 w-3 mr-1" />
                AI Analysis Ready
              </Badge>
            </div>

            <ScrollArea className="h-[300px]">
              <div className="space-y-3">
                {tradievaStrategyMeetings.map((meetingLink) => (
                  <Card key={meetingLink.id} className="border-l-4 border-l-blue-500">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <h5 className="font-medium text-sm mb-2">
                            {meetingLink.meeting.title}
                          </h5>
                          
                          <div className="flex items-center space-x-4 text-xs text-gray-600 mb-3">
                            <div className="flex items-center space-x-1">
                              <Calendar className="h-3 w-3" />
                              <span>{formatDate(meetingLink.meeting.startTime)}</span>
                            </div>
                            <div className="flex items-center space-x-1">
                              <Clock className="h-3 w-3" />
                              <span>{formatDuration(meetingLink.meeting.duration)}</span>
                            </div>
                            <div className="flex items-center space-x-1">
                              <Users className="h-3 w-3" />
                              <span>{meetingLink.meeting.participants.length} participants</span>
                            </div>
                          </div>

                          <div className="flex items-center space-x-2">
                            <Badge 
                              variant="outline" 
                              className="text-xs bg-blue-50 text-blue-700"
                            >
                              <Tag className="h-3 w-3 mr-1" />
                              TradieVA Strategy
                            </Badge>
                            <Badge 
                              variant="outline" 
                              className="text-xs"
                            >
                              Confidence: {meetingLink.confidenceScore}%
                            </Badge>
                          </div>
                        </div>

                        <div className="flex flex-col space-y-2 ml-4">
                          <Button
                            onClick={() => handleStartAnalysis(meetingLink.meeting.id)}
                            disabled={isAnalyzing && selectedMeetingId === meetingLink.meeting.id}
                            size="sm"
                            className="whitespace-nowrap"
                          >
                            {isAnalyzing && selectedMeetingId === meetingLink.meeting.id ? (
                              <>
                                <div className="animate-spin h-3 w-3 mr-2 border border-white border-t-transparent rounded-full" />
                                Analyzing...
                              </>
                            ) : (
                              <>
                                <Brain className="h-3 w-3 mr-2" />
                                Run Analysis
                              </>
                            )}
                          </Button>
                          
                          <Button
                            onClick={() => window.open(`/meetings/${meetingLink.meeting.id}`, '_blank')}
                            variant="outline"
                            size="sm"
                            className="whitespace-nowrap"
                          >
                            <ExternalLink className="h-3 w-3 mr-2" />
                            View Meeting
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </ScrollArea>

            <div className="mt-4 p-4 bg-blue-50 rounded-lg">
              <div className="flex items-start space-x-3">
                <Target className="h-5 w-5 text-blue-600 mt-0.5" />
                <div>
                  <h5 className="font-medium text-blue-900 mb-1">AI Sales Analysis Features</h5>
                  <ul className="text-sm text-blue-800 space-y-1">
                    <li>• Extract customer pain points and challenges</li>
                    <li>• Identify business opportunities and growth potential</li>
                    <li>• Analyze company values and cultural fit</li>
                    <li>• Generate actionable follow-up recommendations</li>
                    <li>• Assess customer readiness and buying signals</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function CustomerDetailsModal({ customer, isOpen, onClose }: CustomerDetailsModalProps) {
  const [linkingMode, setLinkingMode] = useState(false);
  const [selectedMeeting, setSelectedMeeting] = useState<MeetingLink | null>(null);
  const [selectedAnalysis, setSelectedAnalysis] = useState<any>(null);
  const [isAnalysisModalOpen, setIsAnalysisModalOpen] = useState(false);
  const [meetingFilter, setMeetingFilter] = useState('');
  const [showFilteredOnly, setShowFilteredOnly] = useState(false);
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Auto-match mutation
  const autoMatchMutation = useMutation({
    mutationFn: (customerId: number) =>
      apiRequest(`/api/ghl/customers/${customerId}/auto-match`, {
        method: 'POST',
      }),
    onSuccess: (data) => {
      toast({
        title: "Auto-match Complete",
        description: data.message,
      });
      // Refetch meetings for this customer
      queryClient.invalidateQueries({ queryKey: [`/api/ghl/customers/${customer?.id}/meetings`] });
    },
    onError: (error) => {
      toast({
        title: "Auto-match Failed",
        description: error instanceof Error ? error.message : "Failed to match meetings",
        variant: "destructive",
      });
    },
  });

  // Fetch customer's linked meetings
  const { data: meetingLinks = [], isLoading: loadingMeetings } = useQuery<MeetingLink[]>({
    queryKey: [`/api/ghl/customers/${customer?.id}/meetings`],
    enabled: !!customer?.id,
  });

  // Fetch customer's analysis data
  const { data: customerAnalyses = [], isLoading: loadingAnalyses } = useQuery<AnalysisData[]>({
    queryKey: [`/api/ghl/customers/${customer?.id}/analyses`],
    enabled: !!customer?.id,
  });

  // Filter meetings based on search criteria
  const filteredMeetings = meetingLinks.filter(meetingLink => {
    if (!meetingFilter) return true;
    return meetingLink.meeting.title.toLowerCase().includes(meetingFilter.toLowerCase());
  });

  // Apply TradieVA filter for TradieVA related meetings
  const displayedMeetings = showFilteredOnly 
    ? filteredMeetings.filter(meetingLink => 
        meetingLink.meeting.title.toLowerCase().includes('tradieva')
      )
    : filteredMeetings;

  if (!customer) return null;

  const getInitials = (customer: GHLCustomer) => {
    const firstName = customer.firstName || '';
    const lastName = customer.lastName || '';
    return `${firstName[0] || ''}${lastName[0] || ''}`.toUpperCase() || '??';
  };

  const getDisplayName = (customer: GHLCustomer) => {
    const fullName = `${customer.firstName || ''} ${customer.lastName || ''}`.trim();
    return fullName || customer.email || 'Unknown Contact';
  };

  const formatDuration = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    }
    return `${minutes}m`;
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getConfidenceColor = (score: number) => {
    if (score >= 95) return 'bg-green-100 text-green-800';
    if (score >= 80) return 'bg-yellow-100 text-yellow-800';
    return 'bg-red-100 text-red-800';
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center space-x-3">
            <Avatar className="h-10 w-10">
              <AvatarFallback className="text-sm">
                {getInitials(customer)}
              </AvatarFallback>
            </Avatar>
            <div>
              <h2 className="text-xl font-semibold">{getDisplayName(customer)}</h2>
              <p className="text-sm text-gray-600">Customer Details & Call History</p>
            </div>
          </DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="contact" className="overflow-hidden">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="contact" className="flex items-center space-x-2">
              <Users className="h-4 w-4" />
              <span>Contact Info</span>
            </TabsTrigger>
            <TabsTrigger value="meetings" className="flex items-center space-x-2">
              <Video className="h-4 w-4" />
              <span>Meetings ({displayedMeetings.length})</span>
            </TabsTrigger>
            <TabsTrigger value="analyses" className="flex items-center space-x-2">
              <Brain className="h-4 w-4" />
              <span>Analysis ({customerAnalyses.length})</span>
            </TabsTrigger>
            <TabsTrigger value="ai-analysis" className="flex items-center space-x-2">
              <Target className="h-4 w-4" />
              <span>AI Analysis</span>
            </TabsTrigger>
          </TabsList>

          {/* Contact Information Tab */}
          <TabsContent value="contact" className="space-y-4 mt-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2 text-lg">
                  <Users className="h-5 w-5" />
                  <span>Contact Information</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {customer.email && (
                  <div className="flex items-center space-x-3">
                    <Mail className="h-4 w-4 text-gray-500" />
                    <div>
                      <p className="text-sm font-medium">Email</p>
                      <p className="text-sm text-gray-600">{customer.email}</p>
                    </div>
                  </div>
                )}

                {customer.phone && (
                  <div className="flex items-center space-x-3">
                    <Phone className="h-4 w-4 text-gray-500" />
                    <div>
                      <p className="text-sm font-medium">Phone</p>
                      <p className="text-sm text-gray-600">{customer.phone}</p>
                    </div>
                  </div>
                )}

                {customer.companyName && (
                  <div className="flex items-center space-x-3">
                    <Building2 className="h-4 w-4 text-gray-500" />
                    <div>
                      <p className="text-sm font-medium">Company</p>
                      <p className="text-sm text-gray-600">{customer.companyName}</p>
                    </div>
                  </div>
                )}

                {customer.source && (
                  <div className="flex items-center space-x-3">
                    <ExternalLink className="h-4 w-4 text-gray-500" />
                    <div>
                      <p className="text-sm font-medium">GHL Source</p>
                      <p className="text-sm text-gray-600">{customer.source}</p>
                      <p className="text-xs text-gray-400">From GoHighLevel CRM</p>
                    </div>
                  </div>
                )}

                {customer.tags && customer.tags.length > 0 && (
                  <div>
                    <p className="text-sm font-medium mb-2">Tags</p>
                    <div className="flex flex-wrap gap-1">
                      {customer.tags.map((tag, index) => (
                        <Badge key={index} variant="outline" className="text-xs">
                          <Tag className="h-3 w-3 mr-1" />
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  </div>
                )}

                <Separator />

                <div className="grid grid-cols-2 gap-4 text-xs text-gray-500">
                  <div>
                    <p className="font-medium">Created</p>
                    <p>{formatDate(customer.createdAt)}</p>
                  </div>
                  <div>
                    <p className="font-medium">Updated</p>
                    <p>{formatDate(customer.updatedAt)}</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Meetings Tab */}
          <TabsContent value="meetings" className="space-y-4 mt-6">
            <Card className="flex-1">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center space-x-2 text-lg">
                    <Video className="h-5 w-5" />
                    <span>Call History</span>
                    <Badge variant="secondary">
                      {displayedMeetings.length}
                      {showFilteredOnly && <span className="ml-1 text-xs">/ {meetingLinks.length}</span>}
                    </Badge>
                  </CardTitle>
                  <Button
                    variant="outline" 
                    size="sm"
                    onClick={() => setLinkingMode(!linkingMode)}
                  >
                    <LinkIcon className="h-4 w-4 mr-1" />
                    Link Meeting
                  </Button>
                </div>
                
                {/* Filter Controls */}
                <div className="space-y-3">
                  <div className="flex items-center space-x-2">
                    <Filter className="h-4 w-4 text-gray-500" />
                    <Input
                      placeholder="Search meetings..."
                      value={meetingFilter}
                      onChange={(e) => setMeetingFilter(e.target.value)}
                      className="flex-1"
                    />
                    {meetingFilter && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setMeetingFilter('')}
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                  
                  <div className="flex items-center space-x-2 flex-wrap gap-2">
                    <Button
                      variant={showFilteredOnly ? "default" : "outline"}
                      size="sm"
                      onClick={() => setShowFilteredOnly(!showFilteredOnly)}
                      className="text-xs whitespace-nowrap"
                    >
                      <Filter className="h-3 w-3 mr-1" />
                      {showFilteredOnly ? 'Show All Meetings' : 'TradieVA Meetings Only'}
                    </Button>
                    
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => autoMatchMutation.mutate(customer?.id!)}
                      disabled={autoMatchMutation.isPending}
                      className="text-xs"
                    >
                      <Zap className="h-3 w-3 mr-1" />
                      {autoMatchMutation.isPending ? 'Matching...' : 'Auto-Match'}
                    </Button>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <ScrollArea className="h-[400px]">
                  {loadingMeetings ? (
                    <div className="p-4 space-y-3">
                      {[...Array(3)].map((_, i) => (
                        <div key={i} className="animate-pulse">
                          <div className="h-4 bg-gray-300 rounded mb-2"></div>
                          <div className="h-3 bg-gray-200 rounded mb-1"></div>
                          <div className="h-3 bg-gray-200 rounded w-2/3"></div>
                        </div>
                      ))}
                    </div>
                  ) : displayedMeetings.length === 0 ? (
                    <div className="p-6 text-center text-gray-500">
                      <Video className="h-8 w-8 mx-auto mb-2 opacity-50" />
                      <p className="text-sm">No meetings found</p>
                      <p className="text-xs">This customer hasn't been linked to any calls yet</p>
                      <div className="space-y-2 mt-3">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => customer && autoMatchMutation.mutate(customer.id)}
                          disabled={autoMatchMutation.isPending}
                        >
                          <Zap className="h-4 w-4 mr-1" />
                          {autoMatchMutation.isPending ? 'Auto-matching...' : 'Auto-match Meetings'}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setLinkingMode(true)}
                        >
                          <LinkIcon className="h-4 w-4 mr-1" />
                          Link Manually
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-0">
                      {displayedMeetings.map((link, index) => (
                        <div 
                          key={link.id}
                          className={`p-4 hover:bg-gray-50 transition-colors ${
                            index !== displayedMeetings.length - 1 ? 'border-b' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between mb-2">
                            <div className="flex-1 pr-2">
                              <h4 className="font-medium text-sm truncate">
                                {link.meeting.title}
                              </h4>
                              <p className="text-xs text-gray-500 mt-0.5">
                                Zoom Meeting • Actual Call Title
                              </p>
                            </div>
                            <Badge 
                              variant="outline" 
                              className={`text-xs ml-2 ${getConfidenceColor(link.confidenceScore)}`}
                            >
                              {link.confidenceScore}%
                            </Badge>
                          </div>
                          
                          <div className="flex items-center space-x-4 text-xs text-gray-600 mb-2">
                            <div className="flex items-center space-x-1">
                              <Calendar className="h-3 w-3" />
                              <span>{formatDate(link.meeting.startTime)}</span>
                            </div>
                            <div className="flex items-center space-x-1">
                              <Clock className="h-3 w-3" />
                              <span>{formatDuration(link.meeting.duration)}</span>
                            </div>
                          </div>
                          
                          <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-2">
                              <Badge variant="outline" className="text-xs">
                                {link.relationshipType}
                              </Badge>
                              <Badge variant="outline" className="text-xs">
                                {link.matchMethod}
                              </Badge>
                              {link.verifiedByUser && (
                                <Badge variant="outline" className="text-xs bg-green-50 text-green-700">
                                  Verified
                                </Badge>
                              )}
                            </div>
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              className="text-xs"
                              onClick={() => setSelectedMeeting(link)}
                            >
                              View Details
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </ScrollArea>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Analysis Tab */}
          <TabsContent value="analyses" className="space-y-4 mt-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center space-x-2 text-lg">
                  <Brain className="h-5 w-5" />
                  <span>Analysis Results</span>
                  <Badge variant="secondary">
                    {customerAnalyses.length}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <ScrollArea className="h-[500px]">
                  {loadingAnalyses ? (
                    <div className="p-4 space-y-3">
                      {[...Array(3)].map((_, i) => (
                        <div key={i} className="animate-pulse">
                          <div className="h-4 bg-gray-300 rounded mb-2"></div>
                          <div className="h-3 bg-gray-200 rounded mb-1"></div>
                          <div className="h-3 bg-gray-200 rounded w-2/3"></div>
                        </div>
                      ))}
                    </div>
                  ) : customerAnalyses.length === 0 ? (
                    <div className="p-6 text-center text-gray-500">
                      <Brain className="h-8 w-8 mx-auto mb-2 opacity-50" />
                      <p className="text-sm">No analysis found</p>
                      <p className="text-xs">This customer doesn't have any completed analyses yet</p>
                    </div>
                  ) : (
                    <div className="space-y-0">
                      {customerAnalyses.map((analysis, index) => (
                        <div 
                          key={analysis.analysisId}
                          className={`p-4 hover:bg-gray-50 transition-colors ${
                            index !== customerAnalyses.length - 1 ? 'border-b' : ''
                          }`}
                        >
                          <div className="flex items-start justify-between mb-3">
                            <div className="flex-1 pr-2">
                              <h4 className="font-medium text-sm truncate">
                                {analysis.meetingTitle}
                              </h4>
                              <div className="flex items-center space-x-3 text-xs text-gray-500 mt-1">
                                <div className="flex items-center space-x-1">
                                  <Calendar className="h-3 w-3" />
                                  <span>{formatDate(analysis.meetingDate)}</span>
                                </div>
                                <div className="flex items-center space-x-1">
                                  <TrendingUp className="h-3 w-3" />
                                  <span>Confidence: {analysis.overallConfidence}%</span>
                                </div>
                              </div>
                            </div>
                            <Badge 
                              variant="outline" 
                              className={`text-xs ml-2 ${getConfidenceColor(analysis.overallConfidence)}`}
                            >
                              {analysis.overallConfidence}%
                            </Badge>
                          </div>
                          
                          {/* Analysis Summary */}
                          <div className="space-y-2 mb-3">
                            {analysis.analysisData.jobDescription?.positionTitle && (
                              <div className="flex items-center space-x-2 text-xs">
                                <Target className="h-3 w-3 text-blue-500" />
                                <span className="font-medium">Role:</span>
                                <span className="text-gray-600">{analysis.analysisData.jobDescription.positionTitle}</span>
                              </div>
                            )}
                            
                            {analysis.analysisData.currentChallenges?.challenges?.length > 0 && (
                              <div className="flex items-start space-x-2 text-xs">
                                <span className="font-medium text-red-600 mt-0.5">Challenges:</span>
                                <span className="text-gray-600">
                                  {analysis.analysisData.currentChallenges.challenges.slice(0, 2).join(', ')}
                                  {analysis.analysisData.currentChallenges.challenges.length > 2 && '...'}
                                </span>
                              </div>
                            )}
                            
                            {analysis.analysisData.companyValues?.values?.length > 0 && (
                              <div className="flex items-start space-x-2 text-xs">
                                <span className="font-medium text-green-600 mt-0.5">Values:</span>
                                <span className="text-gray-600">
                                  {analysis.analysisData.companyValues.values.slice(0, 3).join(', ')}
                                  {analysis.analysisData.companyValues.values.length > 3 && '...'}
                                </span>
                              </div>
                            )}
                          </div>
                          
                          <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-2">
                              <Badge variant="outline" className="text-xs">
                                <CheckCircle className="h-3 w-3 mr-1" />
                                Completed
                              </Badge>
                            </div>
                            <Button 
                              variant="ghost" 
                              size="sm" 
                              className="text-xs"
                              onClick={() => {
                                setSelectedAnalysis(analysis);
                                setIsAnalysisModalOpen(true);
                              }}
                            >
                              <ExternalLink className="h-3 w-3 mr-1" />
                              View Analysis
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </ScrollArea>
              </CardContent>
            </Card>
          </TabsContent>

          {/* AI Analysis Tab */}
          <TabsContent value="ai-analysis" className="space-y-4 mt-6">
            <AIAnalysisTab 
              customer={customer} 
              meetingLinks={meetingLinks} 
              onClose={onClose}
            />
          </TabsContent>
        </Tabs>
      </DialogContent>

      {/* Meeting Details Modal */}
      <MeetingDetailsModal
        meetingLink={selectedMeeting}
        isOpen={!!selectedMeeting}
        onClose={() => setSelectedMeeting(null)}
      />

      {/* Analysis Details Modal */}
      <Dialog open={isAnalysisModalOpen} onOpenChange={setIsAnalysisModalOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center space-x-2">
              <Brain className="h-5 w-5 text-blue-600" />
              <span>Sales Analysis Details</span>
              {selectedAnalysis && (
                <Badge variant="outline" className="ml-2">
                  Confidence: {selectedAnalysis.overallConfidence}%
                </Badge>
              )}
            </DialogTitle>
          </DialogHeader>

          {selectedAnalysis && (
            <div className="space-y-6">
              {/* Analysis Header */}
              <div className="bg-blue-50 p-4 rounded-lg">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="font-medium text-blue-900">Meeting Analysis Summary</h3>
                  <div className="flex items-center space-x-2 text-sm text-blue-700">
                    <Calendar className="h-4 w-4" />
                    <span>{formatDate(selectedAnalysis.meetingDate)}</span>
                  </div>
                </div>
                <p className="text-sm text-blue-800">
                  AI-powered analysis of the TradieVA Strategy Session meeting conversation.
                </p>
              </div>

              {/* Current Challenges */}
              {selectedAnalysis.analysisData.currentChallenges?.challenges?.length > 0 && (
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2 text-red-700">
                      <Target className="h-5 w-5" />
                      <span>Current Challenges</span>
                      <Badge variant="outline" className="text-xs">
                        {selectedAnalysis.analysisData.currentChallenges.confidenceScore}% confidence
                      </Badge>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="space-y-2">
                      {selectedAnalysis.analysisData.currentChallenges.challenges.map((challenge: string, index: number) => (
                        <li key={index} className="flex items-start space-x-2">
                          <span className="text-red-600 font-bold mt-1">•</span>
                          <span className="text-gray-700">{challenge}</span>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              )}

              {/* Company Values */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2 text-green-700">
                    <Users className="h-5 w-5" />
                    <span>Company Values</span>
                    <Badge variant="outline" className="text-xs">
                      {selectedAnalysis.analysisData.companyValues?.confidenceScore || 0}% confidence
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {selectedAnalysis.analysisData.companyValues?.values?.length > 0 ? (
                    <ul className="space-y-2">
                      {selectedAnalysis.analysisData.companyValues.values.map((value: string, index: number) => (
                        <li key={index} className="flex items-start space-x-2">
                          <span className="text-green-600 font-bold mt-1">•</span>
                          <span className="text-gray-700">{value}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="text-gray-500 italic">No company values identified in the conversation</div>
                  )}
                </CardContent>
              </Card>

              {/* Role Specifications */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2 text-orange-700">
                    <Target className="h-5 w-5" />
                    <span>Role Specifications</span>
                    <Badge variant="outline" className="text-xs">
                      {selectedAnalysis.analysisData.roleSpecifications?.confidenceScore || 0}% confidence
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {selectedAnalysis.analysisData.roleSpecifications?.coreOutcomes?.length > 0 ? (
                    <div>
                      <span className="font-medium text-orange-600">Core Outcomes:</span>
                      <ul className="mt-1 space-y-1">
                        {selectedAnalysis.analysisData.roleSpecifications.coreOutcomes.map((outcome: string, index: number) => (
                          <li key={index} className="flex items-start space-x-2 ml-4">
                            <span className="text-orange-600 font-bold mt-1">•</span>
                            <span className="text-gray-700">{outcome}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <div className="text-gray-500 italic">No core outcomes identified</div>
                  )}
                  
                  {selectedAnalysis.analysisData.roleSpecifications?.kpis?.length > 0 ? (
                    <div>
                      <span className="font-medium text-orange-600">Key Performance Indicators:</span>
                      <ul className="mt-1 space-y-1">
                        {selectedAnalysis.analysisData.roleSpecifications.kpis.map((kpi: string, index: number) => (
                          <li key={index} className="flex items-start space-x-2 ml-4">
                            <span className="text-orange-600 font-bold mt-1">•</span>
                            <span className="text-gray-700">{kpi}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <div className="text-gray-500 italic">No KPIs identified</div>
                  )}
                  
                  {selectedAnalysis.analysisData.roleSpecifications?.reportingStructure ? (
                    <div>
                      <span className="font-medium text-orange-600">Reporting Structure: </span>
                      <span className="text-gray-700">{selectedAnalysis.analysisData.roleSpecifications.reportingStructure}</span>
                    </div>
                  ) : (
                    <div className="text-gray-500 italic">No reporting structure identified</div>
                  )}
                </CardContent>
              </Card>

              {/* Job Description */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2 text-blue-700">
                    <FileText className="h-5 w-5" />
                    <span>Job Description</span>
                    <Badge variant="outline" className="text-xs">
                      {selectedAnalysis.analysisData.jobDescription?.confidenceScore || 0}% confidence
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {selectedAnalysis.analysisData.jobDescription?.positionTitle ? (
                    <div>
                      <span className="font-medium text-blue-600">Position: </span>
                      <span className="text-gray-700">{selectedAnalysis.analysisData.jobDescription.positionTitle}</span>
                    </div>
                  ) : (
                    <div className="text-gray-500 italic">No position title identified</div>
                  )}
                  
                  {selectedAnalysis.analysisData.jobDescription?.companyContext ? (
                    <div>
                      <span className="font-medium text-blue-600">Company Context: </span>
                      <span className="text-gray-700">{selectedAnalysis.analysisData.jobDescription.companyContext}</span>
                    </div>
                  ) : (
                    <div className="text-gray-500 italic">No company context identified</div>
                  )}
                  
                  {selectedAnalysis.analysisData.jobDescription?.primaryResponsibilities?.length > 0 ? (
                    <div>
                      <span className="font-medium text-blue-600">Primary Responsibilities:</span>
                      <ul className="mt-1 space-y-1">
                        {selectedAnalysis.analysisData.jobDescription.primaryResponsibilities.map((resp: string, index: number) => (
                          <li key={index} className="flex items-start space-x-2 ml-4">
                            <span className="text-blue-600 font-bold mt-1">•</span>
                            <span className="text-gray-700">{resp}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <div className="text-gray-500 italic">No primary responsibilities identified</div>
                  )}
                  
                  {selectedAnalysis.analysisData.jobDescription?.requiredQualifications?.length > 0 ? (
                    <div>
                      <span className="font-medium text-blue-600">Required Qualifications:</span>
                      <ul className="mt-1 space-y-1">
                        {selectedAnalysis.analysisData.jobDescription.requiredQualifications.map((qual: string, index: number) => (
                          <li key={index} className="flex items-start space-x-2 ml-4">
                            <span className="text-blue-600 font-bold mt-1">•</span>
                            <span className="text-gray-700">{qual}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <div className="text-gray-500 italic">No required qualifications identified</div>
                  )}
                </CardContent>
              </Card>

              {/* Talent Profile */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2 text-purple-700">
                    <TrendingUp className="h-5 w-5" />
                    <span>Talent Profile</span>
                    <Badge variant="outline" className="text-xs">
                      {selectedAnalysis.analysisData.talentProfile?.confidenceScore || 0}% confidence
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {selectedAnalysis.analysisData.talentProfile?.technicalSkills?.length > 0 ? (
                    <div>
                      <span className="font-medium text-purple-600">Technical Skills:</span>
                      <div className="mt-1 flex flex-wrap gap-2">
                        {selectedAnalysis.analysisData.talentProfile.technicalSkills.map((skill: any, index: number) => (
                          <Badge key={index} variant="outline" className="text-xs bg-purple-50 text-purple-700">
                            {typeof skill === 'string' ? skill : skill.skill || skill.name || JSON.stringify(skill)}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="text-gray-500 italic">No technical skills identified</div>
                  )}
                  
                  {selectedAnalysis.analysisData.talentProfile?.industryExperience?.length > 0 ? (
                    <div>
                      <span className="font-medium text-purple-600">Industry Experience:</span>
                      <div className="mt-1 flex flex-wrap gap-2">
                        {selectedAnalysis.analysisData.talentProfile.industryExperience.map((exp: any, index: number) => (
                          <Badge key={index} variant="outline" className="text-xs bg-purple-50 text-purple-700">
                            {typeof exp === 'string' ? exp : exp.experience || exp.name || JSON.stringify(exp)}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="text-gray-500 italic">No industry experience identified</div>
                  )}
                  
                  {selectedAnalysis.analysisData.talentProfile?.personalityTraits?.length > 0 ? (
                    <div>
                      <span className="font-medium text-purple-600">Personality Traits:</span>
                      <div className="mt-1 flex flex-wrap gap-2">
                        {selectedAnalysis.analysisData.talentProfile.personalityTraits.map((trait: any, index: number) => (
                          <Badge key={index} variant="outline" className="text-xs bg-purple-50 text-purple-700">
                            {typeof trait === 'string' ? trait : trait.trait || trait.name || JSON.stringify(trait)}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="text-gray-500 italic">No personality traits identified</div>
                  )}
                  
                  {selectedAnalysis.analysisData.talentProfile?.workStylePreferences?.length > 0 ? (
                    <div>
                      <span className="font-medium text-purple-600">Work Style Preferences:</span>
                      <div className="mt-1 flex flex-wrap gap-2">
                        {selectedAnalysis.analysisData.talentProfile.workStylePreferences.map((pref: any, index: number) => (
                          <Badge key={index} variant="outline" className="text-xs bg-purple-50 text-purple-700">
                            {typeof pref === 'string' ? pref : pref.preference || pref.name || JSON.stringify(pref)}
                          </Badge>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="text-gray-500 italic">No work style preferences identified</div>
                  )}
                </CardContent>
              </Card>

              {/* Tools & Software */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2 text-indigo-700">
                    <Zap className="h-5 w-5" />
                    <span>Tools & Software Recommendations</span>
                    <Badge variant="outline" className="text-xs">
                      {selectedAnalysis.analysisData.tools?.confidenceScore || 0}% confidence
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {selectedAnalysis.analysisData.tools?.recommendations?.length > 0 ? (
                    <div>
                      <span className="font-medium text-indigo-600">Recommended Tools:</span>
                      <ul className="mt-1 space-y-1">
                        {selectedAnalysis.analysisData.tools.recommendations.map((tool: string, index: number) => (
                          <li key={index} className="flex items-start space-x-2 ml-4">
                            <span className="text-indigo-600 font-bold mt-1">•</span>
                            <span className="text-gray-700">{tool}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : (
                    <div className="text-gray-500 italic">No specific tools or software recommendations identified</div>
                  )}
                </CardContent>
              </Card>

              {/* Analysis Summary */}
              <Card className="border-blue-200 bg-blue-50">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2 text-blue-700">
                    <BarChart3 className="h-5 w-5" />
                    <span>Analysis Summary</span>
                    <Badge variant="outline" className="text-xs">
                      {selectedAnalysis.analysisData.overallConfidence || 0}% overall confidence
                    </Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <span className="font-medium text-blue-600">Challenges Identified:</span>
                      <span className="text-gray-700 ml-2">
                        {selectedAnalysis.analysisData.currentChallenges?.challenges?.length || 0}
                      </span>
                    </div>
                    <div>
                      <span className="font-medium text-blue-600">Company Values:</span>
                      <span className="text-gray-700 ml-2">
                        {selectedAnalysis.analysisData.companyValues?.values?.length || 0}
                      </span>
                    </div>
                    <div>
                      <span className="font-medium text-blue-600">Role KPIs:</span>
                      <span className="text-gray-700 ml-2">
                        {selectedAnalysis.analysisData.roleSpecifications?.kpis?.length || 0}
                      </span>
                    </div>
                    <div>
                      <span className="font-medium text-blue-600">Technical Skills:</span>
                      <span className="text-gray-700 ml-2">
                        {selectedAnalysis.analysisData.talentProfile?.technicalSkills?.length || 0}
                      </span>
                    </div>
                    <div>
                      <span className="font-medium text-blue-600">Tool Recommendations:</span>
                      <span className="text-gray-700 ml-2">
                        {selectedAnalysis.analysisData.tools?.recommendations?.length || 0}
                      </span>
                    </div>
                    <div>
                      <span className="font-medium text-blue-600">Primary Responsibilities:</span>
                      <span className="text-gray-700 ml-2">
                        {selectedAnalysis.analysisData.jobDescription?.primaryResponsibilities?.length || 0}
                      </span>
                    </div>
                  </div>
                  
                  {selectedAnalysis.analysisData.missingInformation?.length > 0 && (
                    <div>
                      <span className="font-medium text-orange-600">Missing Information:</span>
                      <ul className="mt-1 space-y-1">
                        {selectedAnalysis.analysisData.missingInformation.map((info: string, index: number) => (
                          <li key={index} className="flex items-start space-x-2 ml-4">
                            <span className="text-orange-600 font-bold mt-1">•</span>
                            <span className="text-gray-700 text-sm">{info}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Action Buttons */}
              <div className="flex justify-between items-center pt-4 border-t">
                <div className="text-sm text-gray-600">
                  Analysis completed with {selectedAnalysis.overallConfidence}% overall confidence
                </div>
                <div className="flex space-x-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      navigator.clipboard.writeText(JSON.stringify(selectedAnalysis, null, 2));
                      toast({
                        title: "Analysis Copied",
                        description: "Full analysis data copied to clipboard",
                      });
                    }}
                  >
                    <Copy className="h-4 w-4 mr-2" />
                    Copy Data
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsAnalysisModalOpen(false)}
                  >
                    Close
                  </Button>
                </div>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Dialog>
  );
}