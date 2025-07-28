import { useParams } from 'wouter';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Progress } from '@/components/ui/progress';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertCircle, Clock, Calendar, TrendingUp, Target, Users, FileText, User, Eye, CheckCircle, RefreshCw, Zap, X, ExternalLink, Brain, Bot, Sparkles } from 'lucide-react';
import { formatDate, formatDuration } from '@/lib/utils';
import { TradieVAAnalysis } from '@shared/schema';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { AnalysisProgressModal } from '@/components/analysis-progress-modal';
import { ProgressSteps } from '@/components/progress-steps';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { ConfidenceIndicator } from '@/components/confidence-indicator';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

// Contact form schema with business overview fields
const contactFormSchema = z.object({
  fullName: z.string().min(2, 'Full name must be at least 2 characters'),
  email: z.string().email('Please enter a valid email address'),
  mobile: z.string().min(10, 'Please enter a valid mobile number'),
  companyWebsite: z.string().url('Please enter a valid website URL').optional().or(z.literal('')),
  industry: z.string().min(1, 'Please select an industry'),
  // Business overview fields
  website: z.string().optional(),
  socialMediaPages: z.string().optional(),
  businessRunningLength: z.string().optional(),
  businessBrief: z.string().optional(),
  companyValues: z.string().optional(),
  clientTypes: z.string().optional(),
  busyImpactExperience: z.string().optional(),
  // About you fields
  birthday: z.string().optional(),
  passions: z.string().optional(),
  personality: z.string().optional(),
  techSavviness: z.string().optional(),
  freeTimeActivities: z.string().optional(),
  currentBook: z.string().optional(),
  // Your role fields
  businessChallenges: z.string().optional(),
  timeSpending: z.string().optional(),
  teamDetails: z.string().optional(),
  teamNames: z.string().optional(),
  timeManagement: z.string().optional(),
  overwhelmStress: z.string().optional(),
});

type ContactFormData = z.infer<typeof contactFormSchema>;

// Updated Industry Categories matching the backend
const tradieIndustries = [
  'Accounting & Bookkeeping',
  'Air Conditioning & Heating',
  'Cleaning Services',
  'Concreting',
  'Electrical & Solar',
  'Fencing',
  'Flooring',
  'Gardening & Landscaping',
  'Handyman Services',
  'Home Security',
  'Insulation',
  'Painting',
  'Pest Control',
  'Plumbing',
  'Pool Services',
  'Roofing & Guttering',
  'Solar & Renewable Energy',
  'Tiling',
  'Tree Services',
  'Waterproofing',
  'General Contracting',
  'Real Estate',
  'Marketing & Digital Services',
  'Healthcare',
  'Professional Services',
  'Technology',
  'Manufacturing',
  'Retail',
  'Hospitality',
  'Other'
];

interface SharedAnalysisData {
  meeting: {
    id: number;
    title: string;
    startTime: string;
    duration: number;
    participants: Array<{ name: string; email: string }>;
  };
  analysis: TradieVAAnalysis;
  accessCount: number;
  expiresAt: string;
  isAccepted: boolean;
  acceptedAt: string | null;
}

interface ConfidenceScoreProps {
  score: number;
}

function ConfidenceScore({ score }: ConfidenceScoreProps) {
  // Convert decimal score (0.88) to percentage (88)
  const percentageScore = score > 1 ? score : score * 100;
  
  const getConfidenceColor = (percentage: number) => {
    if (percentage >= 80) return 'bg-green-500';
    if (percentage >= 60) return 'bg-yellow-500';
    return 'bg-red-500';
  };

  const getConfidenceLabel = (percentage: number) => {
    if (percentage >= 80) return 'High';
    if (percentage >= 60) return 'Medium';
    return 'Low';
  };

  return (
    <div className="flex items-center gap-2">
      <div className="w-16 bg-gray-200 rounded-full h-2">
        <div 
          className={`h-2 rounded-full ${getConfidenceColor(percentageScore)}`}
          style={{ width: `${Math.min(percentageScore, 100)}%` }}
        />
      </div>
      <span className="text-sm font-medium">{Math.round(percentageScore)}%</span>
    </div>
  );
}

interface KeyQuotesProps {
  quotes: string[];
}

function KeyQuotes({ quotes }: KeyQuotesProps) {
  if (!quotes || quotes.length === 0) return null;

  return (
    <div className="mt-4 p-3 bg-blue-50 rounded-lg">
      <h4 className="text-sm font-medium mb-2 text-blue-900">Key Quotes:</h4>
      <div className="space-y-2">
        {quotes.map((quote, index) => (
          <blockquote key={index} className="text-sm italic text-blue-800 border-l-2 border-blue-300 pl-3">
            "{quote}"
          </blockquote>
        ))}
      </div>
    </div>
  );
}

// EditableSection component for section-based editing with individual update buttons
function EditableSection({ 
  title,
  items, 
  onUpdate, 
  color = "blue",
  icon: Icon,
  confidenceScore = 0,
  sectionKey,
  editingSection,
  setEditingSection
}: { 
  title: string;
  items: string[]; 
  onUpdate: (items: string[]) => void; 
  color?: string;
  icon: React.ComponentType<any>;
  confidenceScore?: number;
  sectionKey: string;
  editingSection: string | null;
  setEditingSection: (section: string | null) => void;
}) {
  const [editedItems, setEditedItems] = useState<string[]>(items);
  const isEditing = editingSection === sectionKey;

  useEffect(() => {
    setEditedItems(items);
  }, [items]);

  const handleEdit = () => {
    setEditingSection(sectionKey);
    setEditedItems(items);
  };

  const handleSave = () => {
    onUpdate(editedItems);
    setEditingSection(null);
  };

  const handleCancel = () => {
    setEditedItems(items);
    setEditingSection(null);
  };

  const addItem = () => {
    setEditedItems(prev => [...prev, '']);
  };

  const removeItem = (index: number) => {
    setEditedItems(prev => prev.filter((_, i) => i !== index));
  };

  const updateItem = (index: number, value: string) => {
    setEditedItems(prev => prev.map((item, i) => i === index ? value : item));
  };

  const colorClasses = {
    red: { 
      bg: 'bg-red-50 dark:bg-red-950/20', 
      border: 'border-red-200 dark:border-red-800', 
      text: 'text-red-700 dark:text-red-400',
      icon: 'text-red-600 dark:text-red-400'
    },
    green: { 
      bg: 'bg-green-50 dark:bg-green-950/20', 
      border: 'border-green-200 dark:border-green-800', 
      text: 'text-green-700 dark:text-green-400',
      icon: 'text-green-600 dark:text-green-400'
    },
    blue: { 
      bg: 'bg-blue-50 dark:bg-blue-950/20', 
      border: 'border-blue-200 dark:border-blue-800', 
      text: 'text-blue-700 dark:text-blue-400',
      icon: 'text-blue-600 dark:text-blue-400'
    },
    purple: { 
      bg: 'bg-purple-50 dark:bg-purple-950/20', 
      border: 'border-purple-200 dark:border-purple-800', 
      text: 'text-purple-700 dark:text-purple-400',
      icon: 'text-purple-600 dark:text-purple-400'
    },
    orange: { 
      bg: 'bg-orange-50 dark:bg-orange-950/20', 
      border: 'border-orange-200 dark:border-orange-800', 
      text: 'text-orange-700 dark:text-orange-400',
      icon: 'text-orange-600 dark:text-orange-400'
    }
  };

  const classes = colorClasses[color as keyof typeof colorClasses];

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 shadow-sm">
      {/* Header with title and confidence */}
      <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
          {title}
        </h3>
        <div className="flex items-center gap-3">
          {/* Confidence bar */}
          <div className="flex items-center gap-2">
            <div className="w-16 h-2 bg-gray-200 dark:bg-gray-600 rounded-full overflow-hidden">
              <div 
                className={`h-full ${color === 'red' ? 'bg-green-500' : 
                  color === 'green' ? 'bg-yellow-500' : 
                  color === 'blue' ? 'bg-blue-500' :
                  color === 'purple' ? 'bg-purple-500' : 'bg-orange-500'}`}
                style={{ width: `${confidenceScore}%` }}
              />
            </div>
            <span className="text-sm font-medium text-gray-600 dark:text-gray-300">
              {confidenceScore}%
            </span>
          </div>
          {!isEditing && (
            <Button
              onClick={handleEdit}
              variant="outline" 
              size="sm"
              className="text-xs px-3 py-1"
            >
              Update
            </Button>
          )}
        </div>
      </div>

      {/* Content */}
      <div className="p-4">
        <div className="space-y-2">
          {editedItems.map((item, index) => (
            <div key={index} className="flex items-start gap-3">
              <span className={`mt-1 w-1.5 h-1.5 rounded-full ${
                color === 'red' ? 'bg-red-500' :
                color === 'green' ? 'bg-blue-500' :
                color === 'blue' ? 'bg-blue-500' :
                color === 'purple' ? 'bg-purple-500' : 'bg-orange-500'
              }`}></span>
              {isEditing ? (
                <div className="flex-1 flex items-center gap-2">
                  <input
                    type="text"
                    value={item}
                    onChange={(e) => updateItem(index, e.target.value)}
                    className="flex-1 text-sm text-gray-900 dark:text-gray-100 bg-transparent border-none outline-none"
                    placeholder="Enter item..."
                    autoFocus={index === editedItems.length - 1}
                  />
                  <button
                    onClick={() => removeItem(index)}
                    className="text-red-500 hover:text-red-700 text-lg leading-none"
                  >
                    ×
                  </button>
                </div>
              ) : (
                <span className="text-sm text-gray-700 dark:text-gray-300 leading-relaxed">
                  {item}
                </span>
              )}
            </div>
          ))}
          
          {isEditing && (
            <div className="flex items-start gap-3 mt-3">
              <span className="mt-1 w-1.5 h-1.5 rounded-full bg-gray-300"></span>
              <button
                onClick={addItem}
                className="text-sm text-gray-500 hover:text-green-600 flex items-center gap-1"
              >
                <span className="text-green-500">+</span>
                Add new item...
              </button>
            </div>
          )}
        </div>

        {isEditing && (
          <div className="flex justify-end gap-2 mt-4 pt-3 border-t border-gray-200 dark:border-gray-600">
            <Button
              onClick={handleCancel}
              variant="outline"
              size="sm"
            >
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              size="sm"
              className="bg-green-600 hover:bg-green-700 text-white"
            >
              Save
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}

// Legacy EditableList component for backwards compatibility
function EditableList({ 
  items, 
  onUpdate, 
  color = "blue",
  isEditing = false
}: { 
  items: string[]; 
  onUpdate: (newItems: string[]) => void;
  color?: string;
  isEditing?: boolean;
}) {
  const [newItem, setNewItem] = useState('');
  
  const addItem = () => {
    if (newItem.trim()) {
      onUpdate([...items, newItem.trim()]);
      setNewItem('');
    }
  };
  
  const removeItem = (index: number) => {
    onUpdate(items.filter((_, i) => i !== index));
  };
  
  const updateItem = (index: number, value: string) => {
    const updated = [...items];
    updated[index] = value;
    onUpdate(updated);
  };

  return (
    <div className="space-y-2">
      {items.map((item, index) => (
        <div key={index} className="flex items-start gap-2">
          <span className={`text-${color}-500 mt-1`}>•</span>
          {isEditing ? (
            <div className="flex-1 flex gap-2">
              <input
                type="text"
                value={item}
                onChange={(e) => updateItem(index, e.target.value)}
                className="flex-1 px-2 py-1 border rounded text-sm"
              />
              <button
                onClick={() => removeItem(index)}
                className="text-red-500 hover:text-red-700 text-sm px-2"
              >
                ×
              </button>
            </div>
          ) : (
            <span className="text-sm text-gray-700 dark:text-gray-300">{item}</span>
          )}
        </div>
      ))}
      {isEditing && (
        <div className="flex gap-2">
          <span className={`text-${color}-500 mt-1`}>•</span>
          <input
            type="text"
            value={newItem}
            onChange={(e) => setNewItem(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && addItem()}
            placeholder="Add new item..."
            className="flex-1 px-2 py-1 border rounded text-sm"
          />
          <button
            onClick={addItem}
            className="text-green-500 hover:text-green-700 text-sm px-2"
          >
            +
          </button>
        </div>
      )}
    </div>
  );
}

// Helper function to select the best participant (not host/company email)
function selectBestParticipant(participants: Array<{name: string, email?: string}>) {
  if (!participants || participants.length === 0) return null;
  
  // Filter out likely company/host emails
  const companyDomains = ['tradieva.com', 'gmail.com', 'outlook.com', 'hotmail.com'];
  const externalParticipants = participants.filter(p => {
    if (!p.email) return false;
    const domain = p.email.split('@')[1]?.toLowerCase();
    return domain && !companyDomains.includes(domain);
  });
  
  // Return first external participant, or first participant if none found
  return externalParticipants.length > 0 ? externalParticipants[0] : participants[0];
}

// Helper function to extract website from GHL contact (legacy)
function extractWebsiteFromGHLContact_Legacy(ghlContact: any) {
  if (!ghlContact) return '';
  
  // Check custom fields for website
  if (ghlContact.customFields) {
    const websiteFields = ['website', 'companyWebsite', 'url', 'domain'];
    for (const field of websiteFields) {
      if (ghlContact.customFields[field]) {
        return ghlContact.customFields[field];
      }
    }
  }
  
  // Derive from company name if available
  if (ghlContact.companyName) {
    const cleanName = ghlContact.companyName.toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .replace(/\s+/g, '');
    return `https://www.${cleanName}.com.au`;
  }
  
  return '';
}

// Helper function to extract industry from GHL contact
function extractIndustryFromGHLContact(ghlContact: any) {
  if (!ghlContact) return '';
  
  // Check custom fields for industry information
  if (ghlContact.customFields) {
    const industryFields = ['industry', 'businessType', 'sector', 'category'];
    for (const field of industryFields) {
      if (ghlContact.customFields[field]) {
        return mapToTradieIndustry(ghlContact.customFields[field]);
      }
    }
  }
  
  // Extract from tags if available
  if (ghlContact.tags && Array.isArray(ghlContact.tags)) {
    for (const tag of ghlContact.tags) {
      const mappedIndustry = mapToTradieIndustry(tag);
      if (mappedIndustry) return mappedIndustry;
    }
  }
  
  return '';
}

// Helper function to detect industry from analysis data
function detectIndustryFromAnalysis(analysis: any) {
  if (!analysis) return '';
  
  // Check for industry clues in company values and challenges
  const textToAnalyze = [
    ...(analysis.companyValues?.values || []),
    ...(analysis.currentChallenges?.challenges || []),
    ...(analysis.companyValues?.keyQuotes || []),
    ...(analysis.currentChallenges?.keyQuotes || [])
  ].join(' ').toLowerCase();
  
  // Define industry keywords mapping
  const industryKeywords = {
    'Plumbing & Gas': ['plumbing', 'plumber', 'gas', 'pipes', 'drainage', 'water'],
    'Electrical & Solar': ['electrical', 'electrician', 'solar', 'power', 'wiring', 'electricity'],
    'Building & Construction': ['building', 'construction', 'builder', 'renovation', 'development'],
    'Carpentry & Joinery': ['carpentry', 'carpenter', 'joinery', 'timber', 'wood', 'cabinet'],
    'Painting & Decorating': ['painting', 'painter', 'decorating', 'colour', 'interior'],
    'Roofing & Guttering': ['roofing', 'roof', 'guttering', 'gutter', 'tiles'],
    'Landscaping & Gardening': ['landscaping', 'gardening', 'garden', 'lawn', 'plants'],
    'Pool & Spa Services': ['pool', 'spa', 'swimming', 'filtration', 'chlorine'],
    'Air Conditioning & Heating': ['aircon', 'heating', 'cooling', 'hvac', 'temperature'],
    'Pest Control': ['pest', 'termite', 'bug', 'insect', 'exterminate'],
    'Security Systems': ['security', 'alarm', 'cctv', 'surveillance', 'monitoring'],
    'Fencing & Gates': ['fencing', 'fence', 'gate', 'boundary', 'barrier'],
    'Concreting & Paving': ['concrete', 'paving', 'driveway', 'slab', 'cement'],
    'Cleaning Services': ['cleaning', 'cleaner', 'sanitize', 'maintenance'],
    'Handyman Services': ['handyman', 'maintenance', 'repairs', 'fix', 'odd jobs']
  };
  
  // Find industry with most keyword matches
  let bestMatch = '';
  let maxMatches = 0;
  
  for (const [industry, keywords] of Object.entries(industryKeywords)) {
    const matches = keywords.filter(keyword => textToAnalyze.includes(keyword)).length;
    if (matches > maxMatches) {
      maxMatches = matches;
      bestMatch = industry;
    }
  }
  
  return maxMatches > 0 ? bestMatch : '';
}

// Helper function to map various industry strings to our predefined categories
function mapToTradieIndustry(industryString: string) {
  if (!industryString) return '';
  
  const normalized = industryString.toLowerCase();
  const tradieIndustries = [
    'Plumbing & Gas', 'Electrical & Solar', 'Building & Construction', 'Carpentry & Joinery',
    'Painting & Decorating', 'Roofing & Guttering', 'Tiling & Flooring', 'Landscaping & Gardening',
    'Pool & Spa Services', 'Air Conditioning & Heating', 'Pest Control', 'Security Systems',
    'Fencing & Gates', 'Concreting & Paving', 'Demolition & Excavation', 'Cleaning Services',
    'Handyman Services', 'Glass & Glazing', 'Bathroom & Kitchen', 'Flooring Specialists'
  ];
  
  // Direct match
  for (const industry of tradieIndustries) {
    if (normalized.includes(industry.toLowerCase())) {
      return industry;
    }
  }
  
  // Keyword-based mapping
  const mappings = {
    'plumb': 'Plumbing & Gas',
    'electric': 'Electrical & Solar',
    'solar': 'Electrical & Solar',
    'build': 'Building & Construction',
    'construct': 'Building & Construction',
    'paint': 'Painting & Decorating',
    'roof': 'Roofing & Guttering',
    'landscape': 'Landscaping & Gardening',
    'garden': 'Landscaping & Gardening',
    'pool': 'Pool & Spa Services',
    'aircon': 'Air Conditioning & Heating',
    'heating': 'Air Conditioning & Heating',
    'pest': 'Pest Control',
    'security': 'Security Systems',
    'fence': 'Fencing & Gates',
    'concrete': 'Concreting & Paving',
    'clean': 'Cleaning Services',
    'handyman': 'Handyman Services'
  };
  
  for (const [keyword, industry] of Object.entries(mappings)) {
    if (normalized.includes(keyword)) {
      return industry;
    }
  }
  
  return '';
}

// Helper function to extract website from meeting participant email domains
function extractWebsiteFromGHLContact(sharedData: SharedAnalysisData): string {
  if (!sharedData || !sharedData.meeting) {
    return '';
  }
  
  const meeting = sharedData.meeting;
  
  if (meeting.participants && Array.isArray(meeting.participants) && meeting.participants.length > 0) {
    for (const participant of meeting.participants) {
      if (participant && participant.email) {
        const emailParts = participant.email.split('@');
        if (emailParts.length === 2) {
          const domain = emailParts[1];
          
          // Skip common email providers
          const skipDomains = ['gmail.com', 'outlook.com', 'yahoo.com', 'hotmail.com', 'icloud.com', 'live.com', 'msn.com'];
          
          if (domain && domain.includes('.') && !skipDomains.includes(domain.toLowerCase())) {
            // Check if domain looks like a business domain
            if (domain.includes('.com.au') || domain.includes('.com') || domain.includes('.net.au') || domain.includes('.org')) {
              return `https://www.${domain}`;
            }
          }
        }
      }
    }
  }
  
  return '';
}



export default function SharedAnalysisPage() {
  const params = useParams<{ token: string }>();
  const { token } = params;
  const queryClient = useQueryClient();
  const { toast } = useToast();
  
  // All hooks must be declared at the top level, before any conditional logic
  const [currentAnalysis, setCurrentAnalysis] = useState<TradieVAAnalysis | null>(null);
  const [hasFeedbackSubmitted, setHasFeedbackSubmitted] = useState(false);
  const [editingSection, setEditingSection] = useState<string | null>(null);
  const [editedData, setEditedData] = useState<Record<string, any>>({});
  const [showProgressModal, setShowProgressModal] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [currentStep, setCurrentStep] = useState('Preparing analysis...');
  const [showThankYouModal, setShowThankYouModal] = useState(false);
  const [showBookingCompleteModal, setShowBookingCompleteModal] = useState(false);
  
  // New step management state
  const [progressStep, setProgressStep] = useState(1);
  const [contactConfirmed, setContactConfirmed] = useState(false);
  const [isGeneratingBusinessOverview, setIsGeneratingBusinessOverview] = useState(false);
  const [aiFieldData, setAiFieldData] = useState<any>(null); // Store AI confidence metadata
  
  // Preview mode state
  const [previewMode, setPreviewMode] = useState(false);
  const [aiPreviewData, setAiPreviewData] = useState<any>(null);
  const [contactFormData, setContactFormData] = useState({
    firstName: '',
    lastName: '',
    fullName: '',
    email: '',
    mobile: '',
    companyWebsite: '',
    industry: '',
    // About you fields
    birthday: '',
    passions: '',
    personality: '',
    techSavviness: '',
    freeTimeActivities: '',
    currentBook: '',
    // Your Role fields
    businessChallenges: '',
    timeSpending: '',
    teamDetails: '',
    teamNames: '',
    timeManagement: '',
    overwhelmStress: '',
    // Business Overview fields
    website: '',
    socialMediaPages: '',
    businessRunningLength: '',
    businessBrief: '',
    companyValues: '',
    clientTypes: '',
    busyImpactExperience: ''
  });
  
  // Industry detection state
  const [isDetectingIndustry, setIsDetectingIndustry] = useState(false);
  const [industryDetectionResult, setIndustryDetectionResult] = useState<{
    industry: string;
    confidence: number;
    reasoning?: string;
  } | null>(null);

  // Create form with default values (moved to top with other hooks)
  const form = useForm<ContactFormData>({
    resolver: zodResolver(contactFormSchema),
    defaultValues: {
      fullName: '',
      email: '',
      mobile: '',
      companyWebsite: '',
      industry: '',
    },
  });

  // ALL QUERY AND MUTATION HOOKS MUST BE DECLARED HERE AT TOP LEVEL
  const { data: sharedData, error, isLoading } = useQuery({
    queryKey: [`/api/share-analysis/share/${token}`],
    enabled: !!token,
    staleTime: 0, // Always refetch fresh data
    gcTime: 0, // Don't cache data
  });

  // Check for existing feedback to determine if Accept button should be shown
  const { data: existingFeedback } = useQuery({
    queryKey: ['/api/analysis-feedback/meetings', sharedData ? (sharedData as SharedAnalysisData).meeting.id : null, 'feedback'],
    enabled: !!(sharedData && (sharedData as SharedAnalysisData).meeting.id),
    staleTime: 5000, // Cache for 5 seconds
  });

  // Business overview generation mutation
  const generateBusinessOverviewMutation = useMutation({
    mutationFn: async () => {
      if (!sharedData) {
        throw new Error('No meeting data available');
      }
      const data = sharedData as SharedAnalysisData;
      return apiRequest(`/api/business-overview/generate/${data.meeting.id}`, {
        method: 'POST',
        data: { contactData: contactFormData }
      });
    },
    onSuccess: (data) => {
      if (data.success) {
        // Transform BusinessOverviewField objects to simple string values for form
        const transformedData = {
          // Business Overview fields
          website: data.data.website?.value || '',
          socialMediaPages: data.data.socialMediaPages?.value || '',
          businessRunningLength: data.data.businessRunningLength?.value || '',
          businessBrief: data.data.businessBrief?.value || '',
          companyValues: data.data.companyValues?.value || '',
          clientTypes: data.data.clientTypes?.value || '',
          busyImpactExperience: data.data.busyImpactExperience?.value || '',
          
          // About You fields
          birthday: data.data.birthday?.value || '',
          passions: data.data.passions?.value || '',
          personality: data.data.personality?.value || '',
          techSavviness: data.data.techSavviness?.value || '',
          freeTimeActivities: data.data.freeTimeActivities?.value || '',
          currentBook: data.data.currentBook?.value || '',
          
          // Your Role fields
          businessChallenges: data.data.businessChallenges?.value || '',
          timeSpending: data.data.timeSpending?.value || '',
          teamDetails: data.data.teamDetails?.value || '',
          teamNames: data.data.teamNames?.value || '',
          timeManagement: data.data.timeManagement?.value || '',
          overwhelmStress: data.data.overwhelmStress?.value || ''
        };
        
        // Store both form data and AI metadata
        setContactFormData(prev => ({ ...prev, ...transformedData }));
        setAiFieldData(data.data); // Store confidence data separately
        
        toast({
          title: "Business Overview Generated",
          description: "AI has pre-filled your business overview fields based on the meeting transcript.",
        });
      }
    },
    onError: () => {
      toast({
        title: "Generation Failed", 
        description: "Could not generate business overview. You can still fill the fields manually.",
        variant: "destructive"
      });
    }
  });

  // Preview generation mutation (shows suggestions without applying)
  const generatePreviewMutation = useMutation({
    mutationFn: async () => {
      if (!sharedData) {
        throw new Error('No meeting data available');
      }
      const data = sharedData as SharedAnalysisData;
      return apiRequest(`/api/business-overview/generate/${data.meeting.id}`, {
        method: 'POST',
        data: { contactData: contactFormData }
      });
    },
    onSuccess: (data) => {
      if (data.success) {
        setAiPreviewData(data.data);
        setPreviewMode(true);
        toast({
          title: "Preview Generated",
          description: "Review AI suggestions below. Apply individual fields or all at once.",
        });
      }
    },
    onError: () => {
      toast({
        title: "Preview Failed",
        description: "Could not generate preview. Please try again.",
        variant: "destructive",
      });
    },
  });

  // Accept analysis mutation
  const acceptAnalysisMutation = useMutation({
    mutationFn: async () => {
      return apiRequest(`/api/share-analysis/share/${token}/accept`, {
        method: 'POST'
      });
    },
    onSuccess: () => {
      toast({
        title: "Analysis Accepted",
        description: "Thank you for accepting the analysis. This link is now expired."
      });
      // Refetch to get updated data
      queryClient.invalidateQueries({ 
        queryKey: [`/api/share-analysis/share/${token}`] 
      });
    },
    onError: () => {
      toast({
        title: "Error",
        description: "Failed to accept analysis. Please try again.",
        variant: "destructive"
      });
    }
  });

  // Re-analyze functionality with real-time progress
  const reAnalyzeMutation = useMutation({
    mutationFn: async () => {
      let progressInterval: NodeJS.Timeout | null = null;
      let stepInterval: NodeJS.Timeout | null = null;

      // Show progress modal immediately
      setShowProgressModal(true);
      setAnalysisProgress(0);
      setCurrentStep('Starting analysis...');

      const analysisSteps = [
        'Preparing analysis...',
        'Processing transcript...',
        'Analyzing current challenges...',
        'Extracting company values...',
        'Identifying role specifications...',
        'Building job description...',
        'Creating talent profile...',
        'Calculating confidence scores...',
        'Finalizing results...'
      ];

      // Simulate progress updates
      progressInterval = setInterval(() => {
        setAnalysisProgress(prev => {
          if (prev >= 95) {
            if (progressInterval) clearInterval(progressInterval);
            return 95;
          }
          const increment = Math.random() * 15 + 5; // Random increment between 5-20
          return Math.min(prev + increment, 95);
        });
      }, 1000);

      // Update step messages during progress
      stepInterval = setInterval(() => {
        const randomStep = analysisSteps[Math.floor(Math.random() * analysisSteps.length)];
        setCurrentStep(randomStep);
      }, 2000);

      const cleanupIntervals = () => {
        if (progressInterval) clearInterval(progressInterval);
        if (stepInterval) clearInterval(stepInterval);
      };

      try {
        const response = await fetch(`/api/sales-analysis/meetings/${analysisToDisplay?.meetingId}/analyze`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          credentials: 'include',
        });
        
        if (!response.ok) {
          const errorText = await response.text();
          throw new Error(`Failed to start re-analysis: ${response.status} ${errorText}`);
        }
        
        const result = await response.json();
        
        // Complete progress
        cleanupIntervals();
        setAnalysisProgress(100);
        setCurrentStep('Analysis complete!');
        
        // Update current analysis
        setCurrentAnalysis(result.analysis);
        
        // Brief delay before closing modal
        setTimeout(() => {
          setShowProgressModal(false);
        }, 1000);
        
        return result;
      } catch (error) {
        cleanupIntervals();
        setShowProgressModal(false);
        throw error;
      }
    },
    onSuccess: () => {
      toast({
        title: "Analysis Complete",
        description: "The meeting has been re-analyzed with updated insights."
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Analysis Failed",
        description: error.message || "Failed to re-analyze the meeting. Please try again.",
        variant: "destructive"
      });
    }
  });

  // Industry Detection Mutation
  const industryDetectionMutation = useMutation({
    mutationFn: async (websiteUrl: string) => {
      return apiRequest('/api/industry-detection/analyze', {
        method: 'POST',
        data: { websiteUrl }
      });
    },
    onSuccess: (result) => {
      // Only process results with reasonable confidence
      if (result.confidence > 10) {
        setIndustryDetectionResult({
          industry: result.industry,
          confidence: result.confidence,
          reasoning: result.reasoning
        });
        
        // Auto-select detected industry if confidence is reasonable
        if (result.confidence >= 30) {
          form.setValue('industry', result.industry);
          
          if (result.confidence >= 70) {
            toast({
              title: "Industry Auto-Selected",
              description: `${result.industry} detected and selected with ${result.confidence}% confidence`
            });
          } else {
            toast({
              title: "Industry Detected",
              description: `${result.industry} selected (${result.confidence}% confidence). Please verify or change if needed.`
            });
          }
        }
      } else {
        // Hide very low confidence results
        setIndustryDetectionResult(null);
      }
    },
    onError: (error: Error) => {
      // Silently handle detection failures - no toast notification
      console.error('Industry detection error:', error);
      setIndustryDetectionResult(null);
    },
    onSettled: () => {
      setIsDetectingIndustry(false);
    }
  });

  // Function to trigger industry detection
  const detectIndustryFromWebsite = async (websiteUrl: string) => {
    if (!websiteUrl || websiteUrl.length < 5) return;
    
    setIsDetectingIndustry(true);
    industryDetectionMutation.mutate(websiteUrl);
  };

  // Auto-detect industry when page loads with meeting data
  useEffect(() => {
    try {
      if (sharedData && !form.getValues('industry') && !isDetectingIndustry) {
        const analysisData = sharedData as SharedAnalysisData;
        
        // Extract website from meeting participant email domains
        const extractedWebsite = extractWebsiteFromGHLContact(analysisData);
        
        if (extractedWebsite) {
          // Auto-populate website field
          form.setValue('companyWebsite', extractedWebsite);
          
          // Auto-detect industry from the website
          setTimeout(() => {
            console.log('🚀 Auto-detecting industry from:', extractedWebsite);
            detectIndustryFromWebsite(extractedWebsite);
          }, 1000);
        }
      }
    } catch (error) {
      console.error('Error in auto-detection useEffect:', error);
    }
  }, [sharedData, form, isDetectingIndustry]);

  // Progressive Analysis Mutation - for Step 2 "Confirm and Analyze"
  const progressiveAnalysisMutation = useMutation({
    mutationFn: async () => {
      if (!sharedData || !currentAnalysis) {
        throw new Error('No analysis data available');
      }

      setShowProgressModal(true);
      setAnalysisProgress(0);
      
      // Start progress simulation
      const progressInterval = setInterval(() => {
        setAnalysisProgress(prev => {
          if (prev >= 90) return prev;
          return prev + Math.random() * 15;
        });
      }, 800);

      try {
        const response = await apiRequest('/api/share-analysis/progressive-analyze', {
          method: 'POST',
          data: {
            shareToken: token,
            confirmedInputs: {
              currentChallenges: currentAnalysis.currentChallenges,
              companyValues: currentAnalysis.companyValues,
              roleSpecifications: currentAnalysis.roleSpecifications,
              industry: contactFormData.industry
            }
          }
        });

        // apiRequest already handles response parsing, so result is the parsed JSON
        const result = response;
        
        clearInterval(progressInterval);
        setAnalysisProgress(100);
        
        // Update current analysis with generated sections
        setCurrentAnalysis(prev => prev ? {
          ...prev,
          jobDescription: result.analysis.jobDescription,
          coreRoleObjectives: result.analysis.coreRoleObjectives,
          taskList: result.analysis.taskList || { tasks: [], confidenceScore: 0 },
          tools: result.analysis.tools || { recommendations: [], confidenceScore: 0 }
        } : prev);
        
        // Brief delay before closing modal and advancing
        setTimeout(() => {
          setShowProgressModal(false);
          setProgressStep(3); // Auto-advance to Step 3
        }, 1000);
        
        return result;
      } catch (error) {
        clearInterval(progressInterval);
        setShowProgressModal(false);
        throw error;
      }
    },
    onSuccess: () => {
      toast({
        title: "Analysis Complete",
        description: "Job description and core role objectives have been generated based on your confirmed inputs."
      });
    },
    onError: (error: Error) => {
      toast({
        title: "Analysis Failed",
        description: error.message || "Failed to generate analysis. Please try again.",
        variant: "destructive"
      });
    }
  });

  // Handler for "Confirm and Analyze" button
  const handleConfirmAndAnalyze = async () => {
    // Validate that required input sections have content
    const challenges = currentAnalysis?.currentChallenges?.challenges || [];
    const values = currentAnalysis?.companyValues?.values || [];
    const specs = currentAnalysis?.roleSpecifications?.coreOutcomes || [];

    if (challenges.length === 0 || values.length === 0 || specs.length === 0) {
      toast({
        title: "Missing Information",
        description: "Please ensure all three sections (Challenges, Values, Role Specs) have content before proceeding.",
        variant: "destructive"
      });
      return;
    }

    progressiveAnalysisMutation.mutate();
  };

  // Handler to generate AI-powered business overview (immediate)
  const handleGenerateBusinessOverview = () => {
    if (!sharedData) {
      toast({
        title: "Error",
        description: "Meeting data not available",
        variant: "destructive"
      });
      return;
    }

    setIsGeneratingBusinessOverview(true);
    generateBusinessOverviewMutation.mutate();
  };

  // Handler to generate preview only
  const handleGeneratePreview = () => {
    if (!sharedData) {
      toast({
        title: "Error",
        description: "Meeting data not available",
        variant: "destructive"
      });
      return;
    }

    generatePreviewMutation.mutate();
  };

  // Apply individual field from preview
  const applyPreviewField = (fieldName: string, fieldData: any) => {
    setContactFormData((prev: any) => ({ ...prev, [fieldName]: fieldData.value }));
    setAiFieldData((prev: any) => ({ ...prev, [fieldName]: fieldData }));
    
    toast({
      title: "Field Applied",
      description: `${fieldName} has been updated with AI suggestion.`,
    });
  };

  // Apply all preview suggestions
  const applyAllPreview = () => {
    if (!aiPreviewData) return;
    
    const transformedData = {
      // Business Overview fields
      website: aiPreviewData.website?.value || '',
      socialMediaPages: aiPreviewData.socialMediaPages?.value || '',
      businessRunningLength: aiPreviewData.businessRunningLength?.value || '',
      businessBrief: aiPreviewData.businessBrief?.value || '',
      companyValues: aiPreviewData.companyValues?.value || '',
      clientTypes: aiPreviewData.clientTypes?.value || '',
      busyImpactExperience: aiPreviewData.busyImpactExperience?.value || '',
      
      // About You fields
      birthday: aiPreviewData.birthday?.value || '',
      passions: aiPreviewData.passions?.value || '',
      personality: aiPreviewData.personality?.value || '',
      techSavviness: aiPreviewData.techSavviness?.value || '',
      freeTimeActivities: aiPreviewData.freeTimeActivities?.value || '',
      currentBook: aiPreviewData.currentBook?.value || '',
      
      // Your Role fields
      businessChallenges: aiPreviewData.businessChallenges?.value || '',
      timeSpending: aiPreviewData.timeSpending?.value || '',
      teamDetails: aiPreviewData.teamDetails?.value || '',
      teamNames: aiPreviewData.teamNames?.value || '',
      timeManagement: aiPreviewData.timeManagement?.value || '',
      overwhelmStress: aiPreviewData.overwhelmStress?.value || ''
    };
    
    setContactFormData(prev => ({ ...prev, ...transformedData }));
    setAiFieldData(aiPreviewData);
    setPreviewMode(false);
    setAiPreviewData(null);
    
    toast({
      title: "All Suggestions Applied",
      description: "All AI suggestions have been applied to your form.",
    });
  };

  // Cancel preview mode
  const cancelPreview = () => {
    setPreviewMode(false);
    setAiPreviewData(null);
  };

  // Monitor generation completion
  useEffect(() => {
    if (!generateBusinessOverviewMutation.isPending) {
      setIsGeneratingBusinessOverview(false);
    }
  }, [generateBusinessOverviewMutation.isPending]);

  // Auto-generate business overview when entering Step 4 for the first time
  useEffect(() => {
    if (progressStep === 4 && !contactFormData.businessBrief && !isGeneratingBusinessOverview) {
      // Auto-trigger generation if we have the required data
      if (sharedData && contactFormData.fullName && contactFormData.email) {
        setTimeout(() => {
          handleGenerateBusinessOverview();
        }, 1000); // Small delay to show the button first
      }
    }
  }, [progressStep, contactFormData.businessBrief, isGeneratingBusinessOverview, sharedData, contactFormData.fullName, contactFormData.email]);

  // ALL USEEFFECT HOOKS MUST BE DECLARED HERE AFTER OTHER HOOKS
  // Enhanced contact form data pre-population with GHL integration
  useEffect(() => {
    if (sharedData && !contactFormData.fullName) {
      const data = sharedData as SharedAnalysisData & { ghlContact?: any };
      const meeting = data.meeting;
      const ghlContact = data.ghlContact;
      
      let contactData = {
        firstName: '',
        lastName: '',
        fullName: '',
        email: '',
        mobile: '',
        companyWebsite: '',
        industry: ''
      };

      // Priority 1: Use GHL contact data if available (most accurate)
      if (ghlContact) {
        contactData = {
          firstName: ghlContact.firstName || '',
          lastName: ghlContact.lastName || '',
          fullName: `${ghlContact.firstName || ''} ${ghlContact.lastName || ''}`.trim(),
          email: ghlContact.email || '',
          mobile: ghlContact.phone || '',
          companyWebsite: extractWebsiteFromGHLContact(ghlContact),
          industry: extractIndustryFromGHLContact(ghlContact) || detectIndustryFromAnalysis(data.analysis)
        };
      } else {
        // Priority 2: Fallback to smart participant selection
        const bestParticipant = selectBestParticipant(meeting.participants);
        if (bestParticipant) {
          const nameParts = bestParticipant.name?.split(' ') || [];
          contactData = {
            firstName: nameParts[0] || '',
            lastName: nameParts.slice(1).join(' ') || '',
            fullName: bestParticipant.name || '',
            email: bestParticipant.email || '',
            mobile: '',
            companyWebsite: '',
            industry: detectIndustryFromAnalysis(data.analysis)
          };
        }
      }

      if (contactData.fullName || contactData.email) {
        setContactFormData(prev => ({ 
          ...prev, 
          ...contactData,
          website: contactData.companyWebsite // Pre-fill website field with companyWebsite value
        }));
      }
    }
  }, [sharedData, contactFormData.fullName]);

  // Update form when contactFormData changes
  useEffect(() => {
    form.reset({
      fullName: contactFormData.fullName,
      email: contactFormData.email,
      mobile: contactFormData.mobile,
      companyWebsite: contactFormData.companyWebsite,
      industry: contactFormData.industry,
    });
  }, [contactFormData, form]);

  // Initialize current analysis state  
  useEffect(() => {
    const data = sharedData as SharedAnalysisData;
    if (data?.analysis && !currentAnalysis) {
      setCurrentAnalysis(data.analysis);
    }
  }, [sharedData, currentAnalysis]);

  const progressSteps = [
    'Confirm Profile',
    'Input Review',
    'About You',
    'Business Overview',
    'Generated Results'
  ];

  const onContactFormSubmit = (data: ContactFormData) => {
    setContactFormData({
      ...contactFormData,
      ...data
    });
    setContactConfirmed(true);
    setProgressStep(2);
    toast({
      title: "Contact Information Confirmed",
      description: "Thank you for confirming your details. Moving to analysis review...",
    });
  };

  // Function to update analysis sections
  const updateAnalysisSection = (section: string, items: string[]) => {
    setCurrentAnalysis((prev) => {
      if (!prev) return prev;
      
      // Get the current section data and ensure it's an object
      const currentSection = prev[section as keyof TradieVAAnalysis] as any;
      const baseSection = currentSection && typeof currentSection === 'object' ? currentSection : {};
      
      // Update the appropriate field based on section type
      let updatedSection;
      switch (section) {
        case 'currentChallenges':
          updatedSection = { ...baseSection, challenges: items };
          break;
        case 'companyValues':
          updatedSection = { ...baseSection, values: items };
          break;
        case 'roleSpecifications':
          updatedSection = { ...baseSection, coreOutcomes: items };
          break;
        case 'jobDescription':
          updatedSection = { ...baseSection, primaryResponsibilities: items };
          break;
        case 'coreRoleObjectives':
          updatedSection = { ...baseSection, objectives: items.map(item => ({
            objective: item,
            measurableMetric: "To be defined",
            timeline: "To be defined",
            dependencies: []
          })) };
          break;
        case 'taskList':
          updatedSection = { ...baseSection, tasks: items };
          break;
        case 'tools':
          updatedSection = { ...baseSection, recommendations: items };
          break;
        default:
          updatedSection = items;
      }
      
      return {
        ...prev,
        [section]: updatedSection
      };
    });
  };

  // Handler for "Analyse Again" button with warning
  const handleAnalyseAgain = () => {
    const hasManualEdits = currentAnalysis !== null;
    
    if (hasManualEdits) {
      const userConfirmed = window.confirm(
        "⚠️ Warning: Running 'Analyse Again' will replace all your manual edits with fresh AI-generated content.\n\nYour current changes (like 'Collaboration is key') will be lost.\n\nDo you want to continue?"
      );
      
      if (!userConfirmed) {
        return; // User cancelled
      }
    }
    
    // Clear current analysis to ensure fresh analysis is used
    setCurrentAnalysis(null);
    reAnalyzeMutation.mutate();
  };

  const copyCurrentUrl = () => {
    navigator.clipboard.writeText(window.location.href);
    toast({
      title: "Link copied!",
      description: "Share link has been copied to clipboard",
    });
  };

  // Handler for updating analysis from chatbot
  const handleAnalysisUpdate = (updatedAnalysis: TradieVAAnalysis) => {
    setCurrentAnalysis(updatedAnalysis);
    
    // Also invalidate the query to refetch fresh data
    queryClient.invalidateQueries({ 
      queryKey: [`/api/share-analysis/share/${token}`] 
    });
  };

  const handleEditSection = (section: string) => {
    if (editingSection === section) {
      setEditingSection(null);
      setEditedData({});
    } else {
      setEditingSection(section);
      // Initialize edited data with current section data
      const analysisToUse = currentAnalysis || (sharedData as SharedAnalysisData)?.analysis;
      const currentSection = analysisToUse?.[section as keyof TradieVAAnalysis];
      
      // Deep copy the section data to prevent reference issues
      const sectionCopy = currentSection ? JSON.parse(JSON.stringify(currentSection)) : {};
      setEditedData({ [section]: sectionCopy });
    }
  };

  const updateEditedItem = (section: string, field: string, items: string[]) => {
    setEditedData((prev) => ({
      ...prev,
      [section]: {
        ...prev[section],
        [field]: items
      }
    }));
  };

  const saveSection = (section: string) => {
    const sectionData = editedData[section];
    if (!sectionData) {
      toast({
        title: "No Changes",
        description: "No changes were made to save."
      });
      return;
    }

    // Update the current analysis with edited data
    setCurrentAnalysis((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        [section]: sectionData
      };
    });
    
    setEditingSection(null);
    setEditedData({});
    toast({
      title: "Section Updated",
      description: "Your changes have been saved."
    });
  };

  // Loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading analysis...</p>
        </div>
      </div>
    );
  }

  // Error state
  if (error || !sharedData) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h1 className="text-xl font-semibold mb-2">Analysis Not Found</h1>
          <p className="text-gray-600 mb-4">
            This share link may have expired or is no longer valid.
          </p>
        </div>
      </div>
    );
  }

  const { meeting, analysis, accessCount, expiresAt, isAccepted, acceptedAt } = sharedData as SharedAnalysisData;

  // No analysis check
  if (!analysis) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h1 className="text-xl font-semibold mb-2">Analysis Not Available</h1>
          <p className="text-gray-600 mb-4">
            No analysis data found for this meeting.
          </p>
        </div>
      </div>
    );
  }

  // Use current analysis if available, fallback to original
  const analysisToDisplay = currentAnalysis || analysis;

  // Render step content based on current step
  const renderStepContent = () => {
    switch (progressStep) {
      case 1:
        return (
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-8">
            <div className="max-w-2xl mx-auto">
              <div className="text-center mb-8">
                <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-6">
                  Welcome! 👋
                </h2>
                <p className="text-lg text-gray-600 dark:text-gray-300 mb-4">
                  We'd like to share and confirm with you how we understand your current challenges and how we may be able to help you.
                </p>
                <p className="text-md text-gray-700 dark:text-gray-300">
                  Please confirm your contact information is correct:
                </p>
              </div>

              {/* Contact Form */}
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onContactFormSubmit)} className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <FormField
                      control={form.control}
                      name="fullName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Full Name</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter your full name" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="email"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Email Address</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter your email" type="email" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="mobile"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Mobile Number</FormLabel>
                          <FormControl>
                            <Input placeholder="Enter your mobile number" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="companyWebsite"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Company Website (Optional)</FormLabel>
                          <div className="relative">
                            <FormControl>
                              <Input 
                                placeholder="https://yourwebsite.com" 
                                {...field}
                                onChange={(e) => {
                                  field.onChange(e);
                                  // Auto-detect industry when URL changes and looks complete
                                  const url = e.target.value;
                                  if (url && url.includes('.') && !isDetectingIndustry) {
                                    setTimeout(() => detectIndustryFromWebsite(url), 1000);
                                  }
                                }}
                              />
                            </FormControl>
                            {isDetectingIndustry && (
                              <div className="absolute right-3 top-1/2 transform -translate-y-1/2">
                                <RefreshCw className="w-4 h-4 animate-spin text-blue-500" />
                              </div>
                            )}
                          </div>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="industry"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Industry</FormLabel>
                        <Select onValueChange={field.onChange} value={field.value}>
                          <FormControl>
                            <SelectTrigger>
                              <SelectValue placeholder="Select your industry" />
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {tradieIndustries.map((industry) => (
                              <SelectItem key={industry} value={industry}>
                                {industry}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        {industryDetectionResult && industryDetectionResult.confidence > 10 && (
                          <div className="text-sm text-gray-600 mt-1">
                            <div className="flex items-center gap-2">
                              <Zap className="w-3 h-3 text-blue-500" />
                              <span>
                                AI detected: <strong>{industryDetectionResult.industry}</strong> 
                                ({industryDetectionResult.confidence}% confidence)
                              </span>
                            </div>
                            {industryDetectionResult.reasoning && (
                              <p className="text-xs text-gray-500 mt-1">
                                {industryDetectionResult.reasoning}
                              </p>
                            )}
                          </div>
                        )}
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  {/* Navigation */}
                  <div className="flex justify-center pt-6">
                    <Button 
                      type="submit"
                      size="lg"
                      className="px-8"
                    >
                      Confirm Details & Continue
                    </Button>
                  </div>
                </form>
              </Form>
            </div>
          </div>
        );
      
      case 2:
        return (
          <div className="space-y-6">
            {/* Header */}
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6">
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                Review & Confirm Input Details
              </h2>
              <p className="text-gray-600 dark:text-gray-300">
                Please review and confirm the key information below. We'll use this to generate a targeted job description and talent profile.
              </p>
            </div>

            {/* Input Sections - 3 sections only */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Current Challenges */}
              <EditableSection
                title="Current Challenges"
                items={analysisToDisplay?.currentChallenges?.challenges || []}
                onUpdate={(newItems) => updateAnalysisSection('currentChallenges', newItems)}
                color="red"
                icon={Target}
                confidenceScore={analysisToDisplay?.currentChallenges?.confidenceScore || 0}
                sectionKey="currentChallenges"
                editingSection={editingSection}
                setEditingSection={setEditingSection}
              />

              {/* Company Values */}
              <EditableSection
                title="Company Values"
                items={analysisToDisplay?.companyValues?.values || []}
                onUpdate={(newItems) => updateAnalysisSection('companyValues', newItems)}
                color="green"
                icon={Users}
                confidenceScore={analysisToDisplay?.companyValues?.confidenceScore || 0}
                sectionKey="companyValues"
                editingSection={editingSection}
                setEditingSection={setEditingSection}
              />

              {/* Role Specifications - spans full width */}
              <div className="lg:col-span-2">
                <EditableSection
                  title="Role Specifications"
                  items={analysisToDisplay?.roleSpecifications?.coreOutcomes || []}
                  onUpdate={(newItems) => updateAnalysisSection('roleSpecifications', newItems)}
                  color="blue"
                  icon={FileText}
                  confidenceScore={analysisToDisplay?.roleSpecifications?.confidenceScore || 0}
                  sectionKey="roleSpecifications"
                  editingSection={editingSection}
                  setEditingSection={setEditingSection}
                />
              </div>
            </div>

            {/* Step 2 Navigation */}
            <div className="flex justify-between items-center pt-8 border-t">
              <Button
                onClick={() => setProgressStep(1)}
                variant="outline"
                size="lg"
                className="flex items-center gap-2"
              >
                ← Back to Profile
              </Button>
              
              <Button
                onClick={() => setProgressStep(3)}
                size="lg"
                className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700"
              >
                Next: About You →
              </Button>
            </div>
          </div>
        );

      case 3:
        return (
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-8">
            <div className="max-w-2xl mx-auto">
              <div className="text-center mb-8">
                <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-6">
                  About You 🌟
                </h2>
                <p className="text-lg text-gray-600 dark:text-gray-300 mb-4">
                  Help us get to know you better! This information helps us understand your personality and working style.
                </p>
              </div>

              {/* AI Generation Buttons for About You */}
              <div className="mb-6">
                <div className="flex gap-3 justify-center mb-3">
                  <Button
                    onClick={handleGeneratePreview}
                    disabled={generatePreviewMutation.isPending || isGeneratingBusinessOverview}
                    variant="outline"
                    className="flex items-center gap-2 border-purple-300 text-purple-600 hover:bg-purple-50"
                  >
                    {generatePreviewMutation.isPending ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-purple-600"></div>
                        Generating Preview...
                      </>
                    ) : (
                      <>
                        <Eye className="w-4 h-4" />
                        Preview AI Suggestions
                      </>
                    )}
                  </Button>
                  
                  <Button
                    onClick={handleGenerateBusinessOverview}
                    disabled={isGeneratingBusinessOverview || generateBusinessOverviewMutation.isPending}
                    variant="outline"
                    className="flex items-center gap-2 border-blue-300 text-blue-600 hover:bg-blue-50"
                  >
                    {isGeneratingBusinessOverview || generateBusinessOverviewMutation.isPending ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                        Auto-filling...
                      </>
                    ) : (
                      <>
                        <Brain className="w-4 h-4" />
                        Auto-fill All Fields
                      </>
                    )}
                  </Button>
                </div>
                
                {previewMode && (
                  <div className="flex gap-2 justify-center mb-3">
                    <Button
                      onClick={applyAllPreview}
                      size="sm"
                      className="bg-green-600 hover:bg-green-700 text-white"
                    >
                      <CheckCircle className="w-4 h-4 mr-1" />
                      Apply All Suggestions
                    </Button>
                    <Button
                      onClick={cancelPreview}
                      size="sm"
                      variant="outline"
                      className="border-gray-300"
                    >
                      <X className="w-4 h-4 mr-1" />
                      Cancel Preview
                    </Button>
                  </div>
                )}
                
                <p className="text-sm text-gray-500 text-center">
                  {previewMode ? (
                    <span className="text-purple-600 font-medium">
                      <Sparkles className="w-4 h-4 inline mr-1" />
                      Preview mode: Review AI suggestions below and apply individual fields or all at once.
                    </span>
                  ) : (
                    "Preview shows suggestions before applying, or auto-fill immediately applies all fields."
                  )}
                </p>
              </div>

              {/* About You Form */}
              <div className="space-y-6">
                {/* Birthday */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      Birthday (so we can celebrate you) :)
                    </label>
                    {aiFieldData?.birthday && (
                      <ConfidenceIndicator 
                        confidence={aiFieldData.birthday.confidence}
                        source={aiFieldData.birthday.source}
                        evidence={aiFieldData.birthday.evidence}
                      />
                    )}
                  </div>
                  
                  {/* Preview Mode - Show suggestion card */}
                  {previewMode && aiPreviewData?.birthday && (
                    <div className="mb-3 p-3 bg-purple-50 border border-purple-200 rounded-md">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium text-purple-800">AI Suggestion:</span>
                        <div className="flex items-center gap-2">
                          <ConfidenceIndicator 
                            confidence={aiPreviewData.birthday.confidence}
                            source={aiPreviewData.birthday.source}
                            evidence={aiPreviewData.birthday.evidence}
                          />
                          <Button
                            size="sm"
                            onClick={() => applyPreviewField('birthday', aiPreviewData.birthday)}
                            className="bg-green-600 hover:bg-green-700 text-white text-xs"
                          >
                            Apply
                          </Button>
                        </div>
                      </div>
                      <p className="text-sm text-gray-700 bg-white p-2 rounded border">
                        {aiPreviewData.birthday.value || 'No suggestion available'}
                      </p>
                    </div>
                  )}
                  
                  <input
                    type="date"
                    value={contactFormData.birthday}
                    onChange={(e) => setContactFormData(prev => ({ ...prev, birthday: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    We only need the day and month, feel free to make up a year.
                  </p>
                </div>

                {/* Passions */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      Please share your passions, other than your business, what are your hobbies, what makes you shine and fuels your passion within? *
                    </label>
                    {aiFieldData?.passions && (
                      <ConfidenceIndicator 
                        confidence={aiFieldData.passions.confidence}
                        source={aiFieldData.passions.source}
                        evidence={aiFieldData.passions.evidence}
                      />
                    )}
                  </div>
                  
                  {/* Preview Mode - Show suggestion card */}
                  {previewMode && aiPreviewData?.passions && (
                    <div className="mb-3 p-3 bg-purple-50 border border-purple-200 rounded-md">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium text-purple-800">AI Suggestion:</span>
                        <div className="flex items-center gap-2">
                          <ConfidenceIndicator 
                            confidence={aiPreviewData.passions.confidence}
                            source={aiPreviewData.passions.source}
                            evidence={aiPreviewData.passions.evidence}
                          />
                          <Button
                            size="sm"
                            onClick={() => applyPreviewField('passions', aiPreviewData.passions)}
                            className="bg-green-600 hover:bg-green-700 text-white text-xs"
                          >
                            Apply
                          </Button>
                        </div>
                      </div>
                      <p className="text-sm text-gray-700 bg-white p-2 rounded border">
                        {aiPreviewData.passions.value || 'No suggestion available'}
                      </p>
                    </div>
                  )}
                  
                  <textarea
                    rows={4}
                    value={contactFormData.passions}
                    onChange={(e) => setContactFormData(prev => ({ ...prev, passions: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Tell us about your passions and hobbies..."
                  />
                </div>

                {/* Personality */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      How would you describe your Personality? *
                    </label>
                    {aiFieldData?.personality && (
                      <ConfidenceIndicator 
                        confidence={aiFieldData.personality.confidence}
                        source={aiFieldData.personality.source}
                        evidence={aiFieldData.personality.evidence}
                      />
                    )}
                  </div>
                  
                  {/* Preview Mode - Show suggestion card */}
                  {previewMode && aiPreviewData?.personality && (
                    <div className="mb-3 p-3 bg-purple-50 border border-purple-200 rounded-md">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium text-purple-800">AI Suggestion:</span>
                        <div className="flex items-center gap-2">
                          <ConfidenceIndicator 
                            confidence={aiPreviewData.personality.confidence}
                            source={aiPreviewData.personality.source}
                            evidence={aiPreviewData.personality.evidence}
                          />
                          <Button
                            size="sm"
                            onClick={() => applyPreviewField('personality', aiPreviewData.personality)}
                            className="bg-green-600 hover:bg-green-700 text-white text-xs"
                          >
                            Apply
                          </Button>
                        </div>
                      </div>
                      <p className="text-sm text-gray-700 bg-white p-2 rounded border">
                        {aiPreviewData.personality.value || 'No suggestion available'}
                      </p>
                    </div>
                  )}
                  
                  <input
                    type="text"
                    value={contactFormData.personality}
                    onChange={(e) => setContactFormData(prev => ({ ...prev, personality: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Describe your personality..."
                  />
                </div>

                {/* Tech Savviness */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      What level of tech savvy are you? (1 - your mum shows you how to use an iPhone, 5 - you built your website from scratch... and loved it) *
                    </label>
                    {aiFieldData?.techSavviness && (
                      <ConfidenceIndicator 
                        confidence={aiFieldData.techSavviness.confidence}
                        source={aiFieldData.techSavviness.source}
                        evidence={aiFieldData.techSavviness.evidence}
                      />
                    )}
                  </div>
                  
                  {/* Preview Mode - Show suggestion card */}
                  {previewMode && aiPreviewData?.techSavviness && (
                    <div className="mb-3 p-3 bg-purple-50 border border-purple-200 rounded-md">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium text-purple-800">AI Suggestion:</span>
                        <div className="flex items-center gap-2">
                          <ConfidenceIndicator 
                            confidence={aiPreviewData.techSavviness.confidence}
                            source={aiPreviewData.techSavviness.source}
                            evidence={aiPreviewData.techSavviness.evidence}
                          />
                          <Button
                            size="sm"
                            onClick={() => applyPreviewField('techSavviness', aiPreviewData.techSavviness)}
                            className="bg-green-600 hover:bg-green-700 text-white text-xs"
                          >
                            Apply
                          </Button>
                        </div>
                      </div>
                      <p className="text-sm text-gray-700 bg-white p-2 rounded border">
                        {aiPreviewData.techSavviness.value || 'No suggestion available'}
                      </p>
                    </div>
                  )}
                  
                  <select
                    value={contactFormData.techSavviness}
                    onChange={(e) => setContactFormData(prev => ({ ...prev, techSavviness: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="">Select your tech level...</option>
                    <option value="1">1 - Your mum shows you how to use an iPhone</option>
                    <option value="2">2 - Basic user, can navigate apps</option>
                    <option value="3">3 - Comfortable with most technology</option>
                    <option value="4">4 - Can troubleshoot tech issues</option>
                    <option value="5">5 - You built your website from scratch... and loved it</option>
                  </select>
                </div>

                {/* Free Time Activities */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      If you got some more free time, who would you like to spend more time with and what would you do with them? *
                    </label>
                    {aiFieldData?.freeTimeActivities && (
                      <ConfidenceIndicator 
                        confidence={aiFieldData.freeTimeActivities.confidence}
                        source={aiFieldData.freeTimeActivities.source}
                        evidence={aiFieldData.freeTimeActivities.evidence}
                      />
                    )}
                  </div>
                  
                  {/* Preview Mode - Show suggestion card */}
                  {previewMode && aiPreviewData?.freeTimeActivities && (
                    <div className="mb-3 p-3 bg-purple-50 border border-purple-200 rounded-md">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium text-purple-800">AI Suggestion:</span>
                        <div className="flex items-center gap-2">
                          <ConfidenceIndicator 
                            confidence={aiPreviewData.freeTimeActivities.confidence}
                            source={aiPreviewData.freeTimeActivities.source}
                            evidence={aiPreviewData.freeTimeActivities.evidence}
                          />
                          <Button
                            size="sm"
                            onClick={() => applyPreviewField('freeTimeActivities', aiPreviewData.freeTimeActivities)}
                            className="bg-green-600 hover:bg-green-700 text-white text-xs"
                          >
                            Apply
                          </Button>
                        </div>
                      </div>
                      <p className="text-sm text-gray-700 bg-white p-2 rounded border">
                        {aiPreviewData.freeTimeActivities.value || 'No suggestion available'}
                      </p>
                    </div>
                  )}
                  
                  <textarea
                    rows={3}
                    value={contactFormData.freeTimeActivities}
                    onChange={(e) => setContactFormData(prev => ({ ...prev, freeTimeActivities: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Tell us about your ideal free time..."
                  />
                </div>

                {/* Current Book */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      Last one, what book are you reading/listening to at the moment? *
                    </label>
                    {aiFieldData?.currentBook && (
                      <ConfidenceIndicator 
                        confidence={aiFieldData.currentBook.confidence}
                        source={aiFieldData.currentBook.source}
                        evidence={aiFieldData.currentBook.evidence}
                      />
                    )}
                  </div>
                  
                  {/* Preview Mode - Show suggestion card */}
                  {previewMode && aiPreviewData?.currentBook && (
                    <div className="mb-3 p-3 bg-purple-50 border border-purple-200 rounded-md">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium text-purple-800">AI Suggestion:</span>
                        <div className="flex items-center gap-2">
                          <ConfidenceIndicator 
                            confidence={aiPreviewData.currentBook.confidence}
                            source={aiPreviewData.currentBook.source}
                            evidence={aiPreviewData.currentBook.evidence}
                          />
                          <Button
                            size="sm"
                            onClick={() => applyPreviewField('currentBook', aiPreviewData.currentBook)}
                            className="bg-green-600 hover:bg-green-700 text-white text-xs"
                          >
                            Apply
                          </Button>
                        </div>
                      </div>
                      <p className="text-sm text-gray-700 bg-white p-2 rounded border">
                        {aiPreviewData.currentBook.value || 'No suggestion available'}
                      </p>
                    </div>
                  )}
                  
                  <input
                    type="text"
                    value={contactFormData.currentBook}
                    onChange={(e) => setContactFormData(prev => ({ ...prev, currentBook: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="What book are you currently reading or listening to?"
                  />
                </div>

                {/* YOUR ROLE Section */}
                <div className="mt-12 pt-8 border-t border-gray-200 dark:border-gray-700">
                  <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-6">
                    YOUR ROLE
                  </h3>
                  <p className="text-lg text-gray-600 dark:text-gray-300 mb-6">
                    Where are you at?
                  </p>

                  {/* Business Challenges */}
                  <div className="mb-6">
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        What would you the say the Top 3 business challenges in your business are right now? And what is the impact? *
                      </label>
                      {aiFieldData?.businessChallenges && (
                        <ConfidenceIndicator 
                          confidence={aiFieldData.businessChallenges.confidence}
                          source={aiFieldData.businessChallenges.source}
                          evidence={aiFieldData.businessChallenges.evidence}
                        />
                      )}
                    </div>
                    
                    {/* Preview Mode - Show suggestion card */}
                    {previewMode && aiPreviewData?.businessChallenges && (
                      <div className="mb-3 p-3 bg-purple-50 border border-purple-200 rounded-md">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-medium text-purple-800">AI Suggestion:</span>
                          <div className="flex items-center gap-2">
                            <ConfidenceIndicator 
                              confidence={aiPreviewData.businessChallenges.confidence}
                              source={aiPreviewData.businessChallenges.source}
                              evidence={aiPreviewData.businessChallenges.evidence}
                            />
                            <Button
                              size="sm"
                              onClick={() => applyPreviewField('businessChallenges', aiPreviewData.businessChallenges)}
                              className="bg-green-600 hover:bg-green-700 text-white text-xs"
                            >
                              Apply
                            </Button>
                          </div>
                        </div>
                        <p className="text-sm text-gray-700 bg-white p-2 rounded border">
                          {aiPreviewData.businessChallenges.value || 'No suggestion available'}
                        </p>
                      </div>
                    )}
                    
                    <textarea
                      rows={4}
                      value={contactFormData.businessChallenges}
                      onChange={(e) => setContactFormData(prev => ({ ...prev, businessChallenges: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="e.g When we get busy, our response times slip and this has an impact on our reputation but also we risk losing jobs when we dont quote fast enough or clients when we arent proactive."
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Example: missing leads, delayed response times, inconsistent communication, having to go back to the computer after putting the kids to bed ....
                    </p>
                  </div>

                  {/* Time Spending */}
                  <div className="mb-6">
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        Where are you spending the most of your time?
                      </label>
                      {aiFieldData?.timeSpending && (
                        <ConfidenceIndicator 
                          confidence={aiFieldData.timeSpending.confidence}
                          source={aiFieldData.timeSpending.source}
                          evidence={aiFieldData.timeSpending.evidence}
                        />
                      )}
                    </div>
                    
                    {/* Preview Mode - Show suggestion card */}
                    {previewMode && aiPreviewData?.timeSpending && (
                      <div className="mb-3 p-3 bg-purple-50 border border-purple-200 rounded-md">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-medium text-purple-800">AI Suggestion:</span>
                          <div className="flex items-center gap-2">
                            <ConfidenceIndicator 
                              confidence={aiPreviewData.timeSpending.confidence}
                              source={aiPreviewData.timeSpending.source}
                              evidence={aiPreviewData.timeSpending.evidence}
                            />
                            <Button
                              size="sm"
                              onClick={() => applyPreviewField('timeSpending', aiPreviewData.timeSpending)}
                              className="bg-green-600 hover:bg-green-700 text-white text-xs"
                            >
                              Apply
                            </Button>
                          </div>
                        </div>
                        <p className="text-sm text-gray-700 bg-white p-2 rounded border">
                          {aiPreviewData.timeSpending.value || 'No suggestion available'}
                        </p>
                      </div>
                    )}
                    
                    <textarea
                      rows={3}
                      value={contactFormData.timeSpending}
                      onChange={(e) => setContactFormData(prev => ({ ...prev, timeSpending: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="e.g - Myself - mornings emails, onsite for most of the day, nighttime catching up on invoicing. (if the talent will be supporting multiple people, you can add them here too)"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      When are you up? What is the flow of your normal day? when do you knock off? Where are you spending the majority of the time? If you are on the tools, how much is paid and how much is unpaid?
                    </p>
                  </div>

                  {/* Team Details */}
                  <div className="mb-6">
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        Your Team - who is in your corner? *
                      </label>
                      {aiFieldData?.teamDetails && (
                        <ConfidenceIndicator 
                          confidence={aiFieldData.teamDetails.confidence}
                          source={aiFieldData.teamDetails.source}
                          evidence={aiFieldData.teamDetails.evidence}
                        />
                      )}
                    </div>
                    
                    {/* Preview Mode - Show suggestion card */}
                    {previewMode && aiPreviewData?.teamDetails && (
                      <div className="mb-3 p-3 bg-purple-50 border border-purple-200 rounded-md">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-medium text-purple-800">AI Suggestion:</span>
                          <div className="flex items-center gap-2">
                            <ConfidenceIndicator 
                              confidence={aiPreviewData.teamDetails.confidence}
                              source={aiPreviewData.teamDetails.source}
                              evidence={aiPreviewData.teamDetails.evidence}
                            />
                            <Button
                              size="sm"
                              onClick={() => applyPreviewField('teamDetails', aiPreviewData.teamDetails)}
                              className="bg-green-600 hover:bg-green-700 text-white text-xs"
                            >
                              Apply
                            </Button>
                          </div>
                        </div>
                        <p className="text-sm text-gray-700 bg-white p-2 rounded border">
                          {aiPreviewData.teamDetails.value || 'No suggestion available'}
                        </p>
                      </div>
                    )}
                    
                    <textarea
                      rows={3}
                      value={contactFormData.teamDetails}
                      onChange={(e) => setContactFormData(prev => ({ ...prev, teamDetails: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="3 x FT (office), 2 x FT (Site), 2 x Apprentices, Accountant, Bookkeeper, Business Coach, HR Consultant"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      e.g. Full time employees, Part time Employees, Apprentices, Accountant, Book keeper, Business Coach, IT or Web Support, HR Consultant, Safety Consultant, Marketing Consultant, Other
                    </p>
                  </div>

                  {/* Team Names */}
                  <div className="mb-6">
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        Please list their names and roles *
                      </label>
                      {aiFieldData?.teamNames && (
                        <ConfidenceIndicator 
                          confidence={aiFieldData.teamNames.confidence}
                          source={aiFieldData.teamNames.source}
                          evidence={aiFieldData.teamNames.evidence}
                        />
                      )}
                    </div>
                    
                    {/* Preview Mode - Show suggestion card */}
                    {previewMode && aiPreviewData?.teamNames && (
                      <div className="mb-3 p-3 bg-purple-50 border border-purple-200 rounded-md">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-medium text-purple-800">AI Suggestion:</span>
                          <div className="flex items-center gap-2">
                            <ConfidenceIndicator 
                              confidence={aiPreviewData.teamNames.confidence}
                              source={aiPreviewData.teamNames.source}
                              evidence={aiPreviewData.teamNames.evidence}
                            />
                            <Button
                              size="sm"
                              onClick={() => applyPreviewField('teamNames', aiPreviewData.teamNames)}
                              className="bg-green-600 hover:bg-green-700 text-white text-xs"
                            >
                              Apply
                            </Button>
                          </div>
                        </div>
                        <p className="text-sm text-gray-700 bg-white p-2 rounded border">
                          {aiPreviewData.teamNames.value || 'No suggestion available'}
                        </p>
                      </div>
                    )}
                    
                    <textarea
                      rows={3}
                      value={contactFormData.teamNames}
                      onChange={(e) => setContactFormData(prev => ({ ...prev, teamNames: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="e.g - Myself - Director/Sales/Ops, Jane - Office Manager, John - Site supervisor, Employsure - HR, Future Builder - Coaching community"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      Who are they and what do they do for you? for example "John Full time Carpenter" or "Jane from JM Bookkeepers BAS only"
                    </p>
                  </div>

                  {/* Time Management */}
                  <div className="mb-6">
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        Time management? When are you able to completely switch off (no calls, emails etc.) *
                      </label>
                      {aiFieldData?.timeManagement && (
                        <ConfidenceIndicator 
                          confidence={aiFieldData.timeManagement.confidence}
                          source={aiFieldData.timeManagement.source}
                          evidence={aiFieldData.timeManagement.evidence}
                        />
                      )}
                    </div>
                    
                    {/* Preview Mode - Show suggestion card */}
                    {previewMode && aiPreviewData?.timeManagement && (
                      <div className="mb-3 p-3 bg-purple-50 border border-purple-200 rounded-md">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-medium text-purple-800">AI Suggestion:</span>
                          <div className="flex items-center gap-2">
                            <ConfidenceIndicator 
                              confidence={aiPreviewData.timeManagement.confidence}
                              source={aiPreviewData.timeManagement.source}
                              evidence={aiPreviewData.timeManagement.evidence}
                            />
                            <Button
                              size="sm"
                              onClick={() => applyPreviewField('timeManagement', aiPreviewData.timeManagement)}
                              className="bg-green-600 hover:bg-green-700 text-white text-xs"
                            >
                              Apply
                            </Button>
                          </div>
                        </div>
                        <p className="text-sm text-gray-700 bg-white p-2 rounded border">
                          {aiPreviewData.timeManagement.value || 'No suggestion available'}
                        </p>
                      </div>
                    )}
                    
                    <textarea
                      rows={3}
                      value={contactFormData.timeManagement}
                      onChange={(e) => setContactFormData(prev => ({ ...prev, timeManagement: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="e.g Currently its only really Sundays I can completely switch off."
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      When are you needing to be available and when can you truly turn off? How much control over how you spend your time do you have?
                    </p>
                  </div>

                  {/* Overwhelm/Stress */}
                  <div className="mb-6">
                    <div className="flex items-center justify-between mb-2">
                      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                        Overwhelm/Stress *
                      </label>
                      {aiFieldData?.overwhelmStress && (
                        <ConfidenceIndicator 
                          confidence={aiFieldData.overwhelmStress.confidence}
                          source={aiFieldData.overwhelmStress.source}
                          evidence={aiFieldData.overwhelmStress.evidence}
                        />
                      )}
                    </div>
                    
                    {/* Preview Mode - Show suggestion card */}
                    {previewMode && aiPreviewData?.overwhelmStress && (
                      <div className="mb-3 p-3 bg-purple-50 border border-purple-200 rounded-md">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-sm font-medium text-purple-800">AI Suggestion:</span>
                          <div className="flex items-center gap-2">
                            <ConfidenceIndicator 
                              confidence={aiPreviewData.overwhelmStress.confidence}
                              source={aiPreviewData.overwhelmStress.source}
                              evidence={aiPreviewData.overwhelmStress.evidence}
                            />
                            <Button
                              size="sm"
                              onClick={() => applyPreviewField('overwhelmStress', aiPreviewData.overwhelmStress)}
                              className="bg-green-600 hover:bg-green-700 text-white text-xs"
                            >
                              Apply
                            </Button>
                          </div>
                        </div>
                        <p className="text-sm text-gray-700 bg-white p-2 rounded border">
                          {aiPreviewData.overwhelmStress.value || 'No suggestion available'}
                        </p>
                      </div>
                    )}
                    
                    <textarea
                      rows={3}
                      value={contactFormData.overwhelmStress}
                      onChange={(e) => setContactFormData(prev => ({ ...prev, overwhelmStress: e.target.value }))}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      placeholder="e.g - Always wondering whether there is something not done or worrying that there is someone I havent got back to.  I also am unclear about my business numbers as the data isnt consistent"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      What are the key things that frustrate you or play on your mind day to day?
                    </p>
                  </div>
                </div>
              </div>

              {/* Step 3 Navigation */}
              <div className="flex justify-between items-center pt-8 border-t mt-8">
                <Button
                  onClick={() => setProgressStep(2)}
                  variant="outline"
                  size="lg"
                  className="flex items-center gap-2"
                >
                  ← Back to Review
                </Button>
                
                <Button
                  onClick={() => setProgressStep(4)}
                  size="lg"
                  className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700"
                >
                  Next: Business Overview →
                </Button>
              </div>
            </div>
          </div>
        );

      case 4:
        return (
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-8">
            <div className="max-w-2xl mx-auto">
              <div className="text-center mb-8">
                <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-6">
                  Your Business Overview - Current State 🏢
                </h2>
                <p className="text-lg text-gray-600 dark:text-gray-300 mb-4">
                  Help us understand your business better to provide more tailored recommendations.
                </p>
                
                {/* AI Generation Buttons */}
                <div className="mb-6">
                  <div className="flex gap-3 justify-center mb-3">
                    <Button
                      onClick={handleGeneratePreview}
                      disabled={generatePreviewMutation.isPending || isGeneratingBusinessOverview}
                      variant="outline"
                      className="flex items-center gap-2 border-purple-300 text-purple-600 hover:bg-purple-50"
                    >
                      {generatePreviewMutation.isPending ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-purple-600"></div>
                          Generating Preview...
                        </>
                      ) : (
                        <>
                          <Eye className="w-4 h-4" />
                          Preview AI Suggestions
                        </>
                      )}
                    </Button>
                    
                    <Button
                      onClick={handleGenerateBusinessOverview}
                      disabled={isGeneratingBusinessOverview || generateBusinessOverviewMutation.isPending}
                      variant="outline"
                      className="flex items-center gap-2 border-blue-300 text-blue-600 hover:bg-blue-50"
                    >
                      {isGeneratingBusinessOverview || generateBusinessOverviewMutation.isPending ? (
                        <>
                          <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                          Auto-filling...
                        </>
                      ) : (
                        <>
                          <Brain className="w-4 h-4" />
                          Auto-fill All Fields
                        </>
                      )}
                    </Button>
                  </div>
                  
                  {previewMode && (
                    <div className="flex gap-2 justify-center mb-3">
                      <Button
                        onClick={applyAllPreview}
                        size="sm"
                        className="bg-green-600 hover:bg-green-700 text-white"
                      >
                        <CheckCircle className="w-4 h-4 mr-1" />
                        Apply All Suggestions
                      </Button>
                      <Button
                        onClick={cancelPreview}
                        size="sm"
                        variant="outline"
                        className="border-gray-300"
                      >
                        <X className="w-4 h-4 mr-1" />
                        Cancel Preview
                      </Button>
                    </div>
                  )}
                  
                  <p className="text-sm text-gray-500">
                    {previewMode ? (
                      <span className="text-purple-600 font-medium">
                        <Sparkles className="w-4 h-4 inline mr-1" />
                        Preview mode: Review AI suggestions below and apply individual fields or all at once.
                      </span>
                    ) : (
                      "Preview shows suggestions before applying, or auto-fill immediately applies all fields."
                    )}
                  </p>
                </div>
              </div>

              {/* Business Overview Form */}
              <div className="space-y-6">
                {/* Website */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      Website
                    </label>
                    {aiFieldData?.website && (
                      <ConfidenceIndicator 
                        confidence={aiFieldData.website.confidence}
                        source={aiFieldData.website.source}
                        evidence={aiFieldData.website.evidence}
                      />
                    )}
                  </div>
                  
                  {/* Preview Mode - Show suggestion card */}
                  {previewMode && aiPreviewData?.website && (
                    <div className="mb-3 p-3 bg-purple-50 border border-purple-200 rounded-md">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium text-purple-800">AI Suggestion:</span>
                        <div className="flex items-center gap-2">
                          <ConfidenceIndicator 
                            confidence={aiPreviewData.website.confidence}
                            source={aiPreviewData.website.source}
                            evidence={aiPreviewData.website.evidence}
                          />
                          <Button
                            size="sm"
                            onClick={() => applyPreviewField('website', aiPreviewData.website)}
                            className="bg-green-600 hover:bg-green-700 text-white text-xs"
                          >
                            Apply
                          </Button>
                        </div>
                      </div>
                      <p className="text-sm text-gray-700 bg-white p-2 rounded border">
                        {aiPreviewData.website.value || 'No suggestion available'}
                      </p>
                    </div>
                  )}
                  
                  <input
                    type="url"
                    value={contactFormData.website}
                    onChange={(e) => setContactFormData(prev => ({ ...prev, website: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Web URL goes here"
                  />
                </div>

                {/* Social Media Pages */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      Social media Pages (Facebook/Instagram/LinkedIn)
                    </label>
                    {aiFieldData?.socialMediaPages && (
                      <ConfidenceIndicator 
                        confidence={aiFieldData.socialMediaPages.confidence}
                        source={aiFieldData.socialMediaPages.source}
                        evidence={aiFieldData.socialMediaPages.evidence}
                      />
                    )}
                  </div>
                  <textarea
                    rows={3}
                    value={contactFormData.socialMediaPages}
                    onChange={(e) => setContactFormData(prev => ({ ...prev, socialMediaPages: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="List your social media pages..."
                  />
                </div>

                {/* Industry (using existing field) */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
                    Industry *
                  </label>
                  <select
                    value={contactFormData.industry}
                    onChange={(e) => setContactFormData(prev => ({ ...prev, industry: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="">Select your industry...</option>
                    {tradieIndustries.map((industry) => (
                      <option key={industry} value={industry}>
                        {industry}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Business Running Length */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      How long has the business been running?
                    </label>
                    {aiFieldData?.businessRunningLength && (
                      <ConfidenceIndicator 
                        confidence={aiFieldData.businessRunningLength.confidence}
                        source={aiFieldData.businessRunningLength.source}
                        evidence={aiFieldData.businessRunningLength.evidence}
                      />
                    )}
                  </div>
                  <input
                    type="text"
                    value={contactFormData.businessRunningLength}
                    onChange={(e) => setContactFormData(prev => ({ ...prev, businessRunningLength: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="e.g. 5 years, 18 months, Just started..."
                  />
                </div>

                {/* Business Brief */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      Your Business Brief - Explain what you do in a few words *
                    </label>
                    {aiFieldData?.businessBrief && (
                      <ConfidenceIndicator 
                        confidence={aiFieldData.businessBrief.confidence}
                        source={aiFieldData.businessBrief.source}
                        evidence={aiFieldData.businessBrief.evidence}
                      />
                    )}
                  </div>
                  
                  {/* Preview Mode - Show suggestion card */}
                  {previewMode && aiPreviewData?.businessBrief && (
                    <div className="mb-3 p-3 bg-purple-50 border border-purple-200 rounded-md">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium text-purple-800">AI Suggestion:</span>
                        <div className="flex items-center gap-2">
                          <ConfidenceIndicator 
                            confidence={aiPreviewData.businessBrief.confidence}
                            source={aiPreviewData.businessBrief.source}
                            evidence={aiPreviewData.businessBrief.evidence}
                          />
                          <Button
                            size="sm"
                            onClick={() => applyPreviewField('businessBrief', aiPreviewData.businessBrief)}
                            className="bg-green-600 hover:bg-green-700 text-white text-xs"
                          >
                            Apply
                          </Button>
                        </div>
                      </div>
                      <p className="text-sm text-gray-700 bg-white p-2 rounded border whitespace-pre-wrap">
                        {aiPreviewData.businessBrief.value || 'No suggestion available'}
                      </p>
                    </div>
                  )}
                  
                  <textarea
                    rows={4}
                    value={contactFormData.businessBrief}
                    onChange={(e) => setContactFormData(prev => ({ ...prev, businessBrief: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="Residential Electrical Contractor in Brisbane focussing on Real Estate and Private clients"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    What do you do, who do you do it for, where do you do it and why should someone come to you over your competition
                  </p>
                </div>

                {/* Company Values */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      Company Values / Core Decision Drivers *
                    </label>
                    {aiFieldData?.companyValues && (
                      <ConfidenceIndicator 
                        confidence={aiFieldData.companyValues.confidence}
                        source={aiFieldData.companyValues.source}
                        evidence={aiFieldData.companyValues.evidence}
                      />
                    )}
                  </div>
                  <textarea
                    rows={4}
                    value={contactFormData.companyValues}
                    onChange={(e) => setContactFormData(prev => ({ ...prev, companyValues: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="e.g Choose quality over profit, We Respond and adapt quickly, We are honest and accountable, We are Solutions focussed"
                  />
                </div>

                {/* Client Types */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      Your current client types / Demographic *
                    </label>
                    {aiFieldData?.clientTypes && (
                      <ConfidenceIndicator 
                        confidence={aiFieldData.clientTypes.confidence}
                        source={aiFieldData.clientTypes.source}
                        evidence={aiFieldData.clientTypes.evidence}
                      />
                    )}
                  </div>
                  <textarea
                    rows={3}
                    value={contactFormData.clientTypes}
                    onChange={(e) => setContactFormData(prev => ({ ...prev, clientTypes: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="e.g 60% Real estate, 20% private, 20% Builders"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    What type of work and for who? What is your client avatar and what is the split? For example you may do 40% maintenance work for real estate and 60% direct to homeowners etc
                  </p>
                </div>

                {/* Busy Impact Experience */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300">
                      What happens when you get busy from a client's perspective? What is the first part of THEIR experience to be impacted/delayed? *
                    </label>
                    {aiFieldData?.busyImpactExperience && (
                      <ConfidenceIndicator 
                        confidence={aiFieldData.busyImpactExperience.confidence}
                        source={aiFieldData.busyImpactExperience.source}
                        evidence={aiFieldData.busyImpactExperience.evidence}
                      />
                    )}
                  </div>
                  <textarea
                    rows={4}
                    value={contactFormData.busyImpactExperience}
                    onChange={(e) => setContactFormData(prev => ({ ...prev, busyImpactExperience: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    placeholder="e.g -first is proactive job updates, then quote response time, then all other response times"
                  />
                  <p className="text-xs text-gray-500 mt-1">
                    When you get busy, what is the FIRST part of the CUSTOMER experience to suffer? Response to initial enquiry, getting quotes out, getting invoices out, scheduling, follow-up?
                  </p>
                </div>
              </div>

              {/* Step 4 Navigation */}
              <div className="flex justify-between items-center pt-8 border-t mt-8">
                <Button
                  onClick={() => setProgressStep(3)}
                  variant="outline"
                  size="lg"
                  className="flex items-center gap-2"
                >
                  ← Back to Your Role
                </Button>
                
                <Button
                  onClick={handleConfirmAndAnalyze}
                  disabled={progressiveAnalysisMutation.isPending}
                  size="lg"
                  className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700"
                >
                  <Zap className="w-4 h-4" />
                  {progressiveAnalysisMutation.isPending ? 'Analyzing...' : 'Confirm and Analyze'}
                </Button>
              </div>
            </div>
          </div>
        );

      case 5:
        return (
          <div className="space-y-6">
            {/* Header */}
            <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6">
              <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
                Generated Analysis Results
              </h2>
              <p className="text-gray-600 dark:text-gray-300">
                Based on your confirmed inputs, here are the AI-generated job description, core role objectives, task list, and recommended tools.
              </p>
            </div>

            {/* Generated Analysis Sections - 2x2 Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Job Description */}
              <EditableSection
                title="Job Description"
                items={analysisToDisplay?.jobDescription?.primaryResponsibilities || []}
                onUpdate={(newItems) => updateAnalysisSection('jobDescription', newItems)}
                color="purple"
                icon={FileText}
                confidenceScore={analysisToDisplay?.jobDescription?.confidenceScore || 0}
                sectionKey="jobDescription"
                editingSection={editingSection}
                setEditingSection={setEditingSection}
              />

              {/* Core Role Objectives */}
              <EditableSection
                title="Core Role Objectives"
                items={analysisToDisplay?.coreRoleObjectives?.objectives?.map(obj => obj.objective) || []}
                onUpdate={(newItems) => updateAnalysisSection('coreRoleObjectives', newItems)}
                color="blue"
                icon={Target}
                confidenceScore={analysisToDisplay?.coreRoleObjectives?.confidenceScore || 0}
                sectionKey="coreRoleObjectives"
                editingSection={editingSection}
                setEditingSection={setEditingSection}
              />

              {/* Task List */}
              <EditableSection
                title="Task List"
                items={analysisToDisplay?.taskList?.tasks || []}
                onUpdate={(newItems) => updateAnalysisSection('taskList', newItems)}
                color="yellow"
                icon={CheckCircle}
                confidenceScore={analysisToDisplay?.taskList?.confidenceScore || 0}
                sectionKey="taskList"
                editingSection={editingSection}
                setEditingSection={setEditingSection}
              />

              {/* Tools & Software */}
              <EditableSection
                title="Tools & Software"
                items={analysisToDisplay?.tools?.recommendations || []}
                onUpdate={(newItems) => updateAnalysisSection('tools', newItems)}
                color="cyan"
                icon={Zap}
                confidenceScore={analysisToDisplay?.tools?.confidenceScore || 0}
                sectionKey="tools"
                editingSection={editingSection}
                setEditingSection={setEditingSection}
              />
            </div>

            {/* Step 4 Navigation */}
            <div className="flex justify-between items-center pt-8 border-t">
              <Button
                onClick={() => setProgressStep(3)}
                variant="outline"
                size="lg"
                className="flex items-center gap-2"
              >
                ← Back to About You
              </Button>
              
              <div className="flex gap-4">
                <Button
                  onClick={() => progressiveAnalysisMutation.mutate()}
                  disabled={progressiveAnalysisMutation.isPending}
                  variant="outline"
                  size="lg"
                  className="flex items-center gap-2"
                >
                  <RefreshCw className="w-4 h-4" />
                  {progressiveAnalysisMutation.isPending ? 'Regenerating...' : 'Regenerate Analysis'}
                </Button>
                
                <Button
                  onClick={() => setShowThankYouModal(true)}
                  size="lg"
                  className="flex items-center gap-2 bg-green-600 hover:bg-green-700"
                >
                  <CheckCircle className="w-4 h-4" />
                  Accept & Complete
                </Button>
              </div>
            </div>
          </div>
        );
      
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="max-w-6xl mx-auto p-6">
        {/* Progress Steps */}
        <ProgressSteps 
          currentStep={progressStep}
          totalSteps={5}
          steps={progressSteps}
        />
        
        {/* Header Section */}
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-blue-100 dark:bg-blue-900 rounded-lg">
                <TrendingUp className="w-6 h-6 text-blue-600 dark:text-blue-400" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-1">
                  {meeting.title}
                </h1>
                <div className="flex items-center gap-4 text-sm text-gray-600 dark:text-gray-400">
                  <div className="flex items-center gap-1">
                    <Calendar className="w-4 h-4" />
                    {formatDate(meeting.startTime)}
                  </div>
                  <div className="flex items-center gap-1">
                    <Clock className="w-4 h-4" />
                    {formatDuration(meeting.duration)}
                  </div>
                  <div className="flex items-center gap-1">
                    <Eye className="w-4 h-4" />
                    {accessCount} views
                  </div>
                </div>
              </div>
            </div>
            
            {/* Copy URL Button */}
            <Button
              onClick={copyCurrentUrl}
              variant="outline"
              size="sm"
              className="flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
              Copy Link
            </Button>
          </div>

          {/* Share Info */}
          <div className="flex items-center justify-between pt-4 border-t border-gray-200 dark:border-gray-700">
            <span className="text-sm text-gray-500 dark:text-gray-400">
              This shared analysis is public and accessible via this link
            </span>
            <span className="text-sm text-gray-500 dark:text-gray-400">
              Expires: {formatDate(expiresAt)}
            </span>
          </div>
        </div>

        {/* Step Content */}
        {renderStepContent()}

        {/* Analysis Progress Modal */}
        <AnalysisProgressModal
          isOpen={showProgressModal}
          onClose={() => setShowProgressModal(false)}
          progress={analysisProgress}
          currentStep={currentStep}
        />

        {/* Calendar Booking Modal */}
        <Dialog open={showThankYouModal} onOpenChange={setShowThankYouModal}>
          <DialogContent className="max-w-5xl w-[95vw] max-h-[95vh] overflow-y-auto p-6">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-blue-600">
                <Calendar className="w-6 h-6" />
                Book Your Kick-off Meeting
              </DialogTitle>
              <DialogDescription className="text-gray-600">
                Schedule a personalized session to discuss your analysis results and create an action plan.
              </DialogDescription>
            </DialogHeader>
            
            <div className="py-4">
              <div className="text-center mb-4">
                <div className="bg-blue-50 dark:bg-blue-900/20 p-4 rounded-lg mb-4">
                  <h3 className="text-lg font-semibold text-blue-800 dark:text-blue-200 mb-2">
                    📅 Ready to Get Started?
                  </h3>
                  <p className="text-blue-700 dark:text-blue-300">
                    Your analysis is complete! Now let's discuss how to implement these insights. 
                    Book a kick-off meeting to create your personalized VA recruitment strategy.
                  </p>
                </div>
              </div>

              {/* Embedded TradieVA Calendar */}
              <div className="bg-white dark:bg-gray-800 rounded-lg border shadow-sm mb-6 overflow-hidden">
                <div className="relative w-full">
                  <iframe 
                    src="https://links.tradieva.com.au/widget/booking/7jipaYhtSSZN5Jjyvkdu" 
                    className="w-full border-0 rounded-lg"
                    style={{ 
                      height: '650px',
                      minHeight: '650px',
                      maxHeight: '70vh'
                    }}
                    scrolling="auto" 
                    title="Book Your Kick-off Meeting"
                    allowFullScreen
                  />
                </div>
                <script src="https://links.tradieva.com.au/js/form_embed.js" type="text/javascript" />
              </div>

              <div className="flex justify-between items-center pt-4 border-t">
                <Button
                  onClick={() => setShowThankYouModal(false)}
                  variant="outline"
                  className="flex items-center gap-2"
                >
                  <X className="w-4 h-4" />
                  Close
                </Button>
                
                <Button
                  onClick={() => {
                    // Show confirmation that booking is complete
                    setShowThankYouModal(false);
                    setShowBookingCompleteModal(true);
                  }}
                  className="flex items-center gap-2 bg-green-600 hover:bg-green-700"
                >
                  <CheckCircle className="w-4 h-4" />
                  I've Booked My Meeting
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Thank You Modal - Shows after booking confirmation */}
        <Dialog open={showBookingCompleteModal} onOpenChange={setShowBookingCompleteModal}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-green-600">
                <CheckCircle className="w-6 h-6" />
                Thank You for Booking!
              </DialogTitle>
              <DialogDescription className="text-gray-600">
                Your kick-off meeting has been scheduled successfully.
              </DialogDescription>
            </DialogHeader>
            
            <div className="py-6">
              <div className="text-center">
                <div className="bg-green-50 dark:bg-green-900/20 p-6 rounded-lg">
                  <h3 className="text-lg font-semibold text-green-800 dark:text-green-200 mb-2">
                    🎉 All Set!
                  </h3>
                  <p className="text-green-700 dark:text-green-300">
                    Your TradieVA analysis is complete and your kick-off meeting is booked. 
                    We're excited to help you implement these insights and grow your business!
                  </p>
                </div>
              </div>
            </div>

            <div className="flex justify-center pt-4 border-t">
              <Button
                onClick={() => {
                  acceptAnalysisMutation.mutate();
                  setShowBookingCompleteModal(false);
                }}
                disabled={acceptAnalysisMutation.isPending}
                size="lg"
                className="px-8"
              >
                <CheckCircle className="w-4 h-4 mr-2" />
                {acceptAnalysisMutation.isPending ? 'Finalizing...' : 'Complete and Close'}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

