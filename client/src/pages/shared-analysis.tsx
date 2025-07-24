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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertCircle, Clock, Calendar, TrendingUp, Target, Users, FileText, User, Eye, CheckCircle, RefreshCw } from 'lucide-react';
import { formatDate, formatDuration } from '@/lib/utils';
import { TradieVAAnalysis } from '@shared/schema';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { AnalysisProgressModal } from '@/components/analysis-progress-modal';
import { ProgressSteps } from '@/components/progress-steps';

// Contact form schema
const contactFormSchema = z.object({
  fullName: z.string().min(2, 'Full name must be at least 2 characters'),
  email: z.string().email('Please enter a valid email address'),
  mobile: z.string().min(10, 'Please enter a valid mobile number'),
  companyWebsite: z.string().url('Please enter a valid website URL').optional().or(z.literal('')),
  industry: z.string().min(1, 'Please select an industry'),
});

type ContactFormData = z.infer<typeof contactFormSchema>;

// 20 Tradie Industry Categories
const tradieIndustries = [
  'Plumbing & Gas',
  'Electrical & Solar',
  'Building & Construction',
  'Carpentry & Joinery',
  'Painting & Decorating',
  'Roofing & Guttering',
  'Tiling & Flooring',
  'Landscaping & Gardening',
  'Pool & Spa Services',
  'Air Conditioning & Heating',
  'Pest Control',
  'Security Systems',
  'Fencing & Gates',
  'Concreting & Paving',
  'Demolition & Excavation',
  'Cleaning Services',
  'Handyman Services',
  'Glass & Glazing',
  'Insulation',
  'Other Trade Services'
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

// Helper function to extract website from GHL contact
function extractWebsiteFromGHLContact(ghlContact: any) {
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

export default function SharedAnalysisPage() {
  const { token } = useParams<{ token: string }>();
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
  
  // New step management state
  const [progressStep, setProgressStep] = useState(1);
  const [contactConfirmed, setContactConfirmed] = useState(false);
  const [contactFormData, setContactFormData] = useState({
    firstName: '',
    lastName: '',
    fullName: '',
    email: '',
    mobile: '',
    companyWebsite: '',
    industry: ''
  });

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
        setContactFormData(prev => ({ ...prev, ...contactData }));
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
    'Contact Details',
    'Overview',
    'Analysis Review',
    'Final Confirmation'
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
        case 'talentProfile':
          updatedSection = { ...baseSection, personalityTraits: items };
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
                          <FormControl>
                            <Input placeholder="https://yourwebsite.com" {...field} />
                          </FormControl>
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
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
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
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-8">
            <div className="max-w-2xl mx-auto text-center">
              <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-6">
                Ready for Analysis Review
              </h2>
              
              <div className="space-y-6">
                <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-700 rounded-lg p-6">
                  <Eye className="w-12 h-12 text-blue-500 mx-auto mb-4" />
                  <h3 className="text-lg font-semibold text-blue-800 dark:text-blue-200 mb-2">
                    Analysis Complete
                  </h3>
                  <p className="text-blue-700 dark:text-blue-300">
                    Your sales call has been analyzed across 5 key areas. Review and edit the insights before final confirmation.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-left">
                  <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Target className="w-4 h-4 text-red-500" />
                      <span className="font-medium text-gray-900 dark:text-white">Current Challenges</span>
                    </div>
                    <p className="text-sm text-gray-600 dark:text-gray-300">Business obstacles and pain points</p>
                  </div>
                  
                  <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <Users className="w-4 h-4 text-green-500" />
                      <span className="font-medium text-gray-900 dark:text-white">Company Values</span>
                    </div>
                    <p className="text-sm text-gray-600 dark:text-gray-300">Core principles and culture</p>
                  </div>
                  
                  <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <FileText className="w-4 h-4 text-blue-500" />
                      <span className="font-medium text-gray-900 dark:text-white">Role Specifications</span>
                    </div>
                    <p className="text-sm text-gray-600 dark:text-gray-300">Key requirements and outcomes</p>
                  </div>
                  
                  <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4">
                    <div className="flex items-center gap-2 mb-2">
                      <FileText className="w-4 h-4 text-purple-500" />
                      <span className="font-medium text-gray-900 dark:text-white">Job Description</span>
                    </div>
                    <p className="text-sm text-gray-600 dark:text-gray-300">Responsibilities and duties</p>
                  </div>
                  
                  <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 md:col-span-2">
                    <div className="flex items-center gap-2 mb-2">
                      <User className="w-4 h-4 text-orange-500" />
                      <span className="font-medium text-gray-900 dark:text-white">Talent Profile</span>
                    </div>
                    <p className="text-sm text-gray-600 dark:text-gray-300">Personality traits and characteristics</p>
                  </div>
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
                  ← Back to Contact Details
                </Button>
                
                <Button
                  onClick={() => setProgressStep(3)}
                  size="lg"
                  className="flex items-center gap-2"
                >
                  Review Analysis →
                </Button>
              </div>
            </div>
          </div>
        );

      case 3:
        return (
          <div className="space-y-6">
            {/* Overall Confidence */}
            <Card className="bg-white dark:bg-gray-800 shadow-sm">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between">
                  <span className="flex items-center gap-2">
                    <TrendingUp className="w-5 h-5 text-blue-600 dark:text-blue-400" />
                    Overall Analysis Confidence
                  </span>
                  <ConfidenceScore score={analysisToDisplay?.overallConfidence || 0} />
                </CardTitle>
              </CardHeader>
              {analysisToDisplay?.missingInformation && analysisToDisplay.missingInformation.length > 0 && (
                <CardContent>
                  <h4 className="text-sm font-medium mb-2 text-gray-700 dark:text-gray-300">Missing Information:</h4>
                  <div className="flex flex-wrap gap-2">
                    {analysisToDisplay.missingInformation.map((info: string, index: number) => (
                      <Badge key={index} variant="outline" className="text-xs">{info}</Badge>
                    ))}
                  </div>
                </CardContent>
              )}
            </Card>

            {/* Analysis Sections in 2x2 Grid */}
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

              {/* Role Specifications */}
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

              {/* Talent Profile - spans full width */}
              <div className="lg:col-span-2">
                <EditableSection
                  title="Talent Profile"
                  items={analysisToDisplay?.talentProfile?.personalityTraits || []}
                  onUpdate={(newItems) => updateAnalysisSection('talentProfile', newItems)}
                  color="orange"
                  icon={User}
                  confidenceScore={analysisToDisplay?.talentProfile?.confidenceScore || 0}
                  sectionKey="talentProfile"
                  editingSection={editingSection}
                  setEditingSection={setEditingSection}
                />
              </div>
            </div>

            {/* Step 3 Navigation */}
            <div className="flex justify-between items-center pt-8 border-t">
              <Button
                onClick={() => setProgressStep(2)}
                variant="outline"
                size="lg"
                className="flex items-center gap-2"
              >
                ← Back to Overview
              </Button>
              
              <div className="flex gap-4">
                <Button
                  onClick={handleAnalyseAgain}
                  disabled={reAnalyzeMutation.isPending}
                  variant="outline"
                  size="lg"
                  className="flex items-center gap-2"
                >
                  <RefreshCw className="w-4 h-4" />
                  {reAnalyzeMutation.isPending ? 'Analyzing...' : 'Analyse Again'}
                </Button>
                
                <Button
                  onClick={() => setProgressStep(4)}
                  size="lg"
                  className="flex items-center gap-2"
                >
                  Continue to Final Review →
                </Button>
              </div>
            </div>
          </div>
        );
      
      case 4:
        return (
          <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm p-8">
            <div className="max-w-2xl mx-auto text-center">
              <h2 className="text-3xl font-bold text-gray-900 dark:text-white mb-6">
                Final Confirmation
              </h2>
              
              <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-700 rounded-lg p-6 mb-8">
                <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-green-800 dark:text-green-200 mb-2">
                  Analysis Review Complete
                </h3>
                <p className="text-green-700 dark:text-green-300">
                  You have reviewed and confirmed the analysis of your meeting. The insights and recommendations are ready for final acceptance.
                </p>
              </div>

              {/* Summary Information */}
              <div className="text-left bg-gray-50 dark:bg-gray-700 rounded-lg p-6 mb-8">
                <h4 className="font-semibold text-gray-900 dark:text-white mb-4">Summary:</h4>
                <div className="space-y-2 text-sm text-gray-600 dark:text-gray-300">
                  <p><strong>Meeting:</strong> {meeting.title}</p>
                  <p><strong>Date:</strong> {formatDate(meeting.startTime)}</p>
                  <p><strong>Duration:</strong> {formatDuration(meeting.duration)}</p>
                  <p><strong>Overall Confidence:</strong> {Math.round((analysisToDisplay?.overallConfidence || 0) * 100)}%</p>
                </div>
              </div>

              {/* Navigation */}
              <div className="flex justify-between items-center pt-8 border-t">
                <Button
                  onClick={() => setProgressStep(3)}
                  variant="outline"
                  size="lg"
                  className="flex items-center gap-2"
                >
                  ← Back to Analysis Review
                </Button>
                
                <Button
                  onClick={() => acceptAnalysisMutation.mutate()}
                  disabled={acceptAnalysisMutation.isPending}
                  size="lg"
                  className="bg-green-600 hover:bg-green-700 text-white px-8 py-3"
                >
                  <CheckCircle className="w-5 h-5 mr-2" />
                  {acceptAnalysisMutation.isPending ? 'Accepting...' : 'Accept Analysis'}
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
          totalSteps={4}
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
      </div>
    </div>
  );
}

