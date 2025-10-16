// Step 1: Personal Profile component for 6-step shared analysis workflow
import { useState, useEffect, useCallback, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, Sparkles, CheckCircle, Database, Shield } from 'lucide-react';
import { personalProfileSchema, PersonalProfile } from '../../../../shared/types/sharedAnalysisWorkflow';
import { Badge } from '@/components/ui/badge';
import { AIFieldIndicator } from '@/components/ui/ai-field-indicator';
import { FieldConfidenceIndicator } from '@/components/ui/field-confidence-indicator';
import { apiRequest, queryClient } from '@/lib/queryClient';
import { Skeleton } from '@/components/ui/skeleton';
import { trackStepLoad } from '@/utils/fieldAnalysisTracking';
import { AIAnalysisProgressModal } from './AIAnalysisProgressModal';
import { 
  isStandardizedFormat, 
  getFieldValue, 
  getFieldConfidence, 
  getFieldSource,
  getFieldTooltip,
  getConfidenceColorClass,
  formatConfidence,
  getConfidenceLevel
} from '@/lib/standardizedFieldUtils';

// Utility function to capitalize names properly
const capitalizeName = (name: string): string => {
  return name
    .toLowerCase()
    .split(' ')
    .map(word => word.trim())
    .filter(word => word.length > 0)
    .map(word => {
      // Handle special cases like O'Connor, McDonald, etc.
      if (word.includes("'")) {
        return word.split("'").map(part => 
          part.charAt(0).toUpperCase() + part.slice(1)
        ).join("'");
      }
      if (word.includes('-')) {
        return word.split('-').map(part => 
          part.charAt(0).toUpperCase() + part.slice(1)
        ).join('-');
      }
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
};

interface StepPersonalProfileProps {
  shareToken: string;
  meetingId?: number;
  initialData?: Partial<PersonalProfile>;
  standardizedData?: any;
  submissionData?: any;  // Add submissionData prop
  onDataChange: (data: Partial<PersonalProfile>) => void;
  onNext: () => void;
  onAiAnalyze?: () => void;
  isLoading?: boolean;
  aiSuggestions?: Partial<PersonalProfile>;
}

interface PrefilledMetadata {
  prefilledFrom?: 'ghl_linked' | 'ghl_auto_match' | 'none';
  confidenceScore?: number;
  prefilledFields?: string[];
  autoAnalyzed?: boolean;
  analysisTimestamp?: string;
  confidence?: number;
  dataSources?: Record<string, string>; // Added to store field data sources
  [key: string]: any; // Allow dynamic property access for analysis fields
  passionAnalysis?: {
    sourceQuotes: Array<{
      quote: string;
      speaker: string;
      timestamp?: string;
      reason: string;
      confidence: number;
    }>;
    summary: string;
    analysisPrompt?: string;
    aiModel?: string;
    aiProvider?: string;
    analysisTimestamp?: string;
  };
  personalityAnalysis?: {
    sourceQuotes: Array<{
      quote: string;
      speaker: string;
      timestamp?: string;
      reason: string;
      confidence: number;
    }>;
    summary: string;
    analysisPrompt?: string;
    aiModel?: string;
    aiProvider?: string;
    analysisTimestamp?: string;
  };
  techComfortAnalysis?: {
    sourceQuotes: Array<{
      quote: string;
      speaker: string;
      timestamp?: string;
      reason: string;
      confidence: number;
    }>;
    summary: string;
    analysisPrompt?: string;
    aiModel?: string;
    aiProvider?: string;
    analysisTimestamp?: string;
  };
  currentReadingAnalysis?: {
    sourceQuotes: Array<{
      quote: string;
      speaker: string;
      timestamp?: string;
      reason: string;
      confidence: number;
    }>;
    summary: string;
    analysisPrompt?: string;
    aiModel?: string;
    aiProvider?: string;
    analysisTimestamp?: string;
    logicSummary?: string;
    transcript?: string;
  };
  freeTimeAnalysis?: {
    sourceQuotes: Array<{
      quote: string;
      speaker: string;
      timestamp?: string;
      reason: string;
      confidence: number;
    }>;
    summary: string;
    analysisPrompt?: string;
    aiModel?: string;
    aiProvider?: string;
    analysisTimestamp?: string;
    logicSummary?: string;
    transcript?: string;
  };
}

export function StepPersonalProfile({
  shareToken,
  initialData,
  standardizedData,
  submissionData,
  onDataChange,
  onNext,
  onAiAnalyze,
  isLoading = false,
  aiSuggestions
}: StepPersonalProfileProps) {
  const [hasAiAnalyzed, setHasAiAnalyzed] = useState(false);
  const [prefilledMetadata, setPrefilledMetadata] = useState<PrefilledMetadata>({});
  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [hasPrefilledData, setHasPrefilledData] = useState(false);
  const [prefilledFields, setPrefilledFields] = useState<Set<string>>(new Set());
  const [aiAnalysisMetadata, setAiAnalysisMetadata] = useState<{
    analysisStatus?: 'idle' | 'analyzing' | 'completed' | 'failed';
    analysisTimestamp?: string;
    confidence?: number;
  }>({});
  const [isAnalysisModalOpen, setIsAnalysisModalOpen] = useState(false);
  const [analysisStage, setAnalysisStage] = useState<'initializing' | 'analyzing' | 'extracting' | 'finalizing' | 'complete'>('initializing');
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  
  const form = useForm<PersonalProfile>({
    resolver: zodResolver(personalProfileSchema),
    defaultValues: {
      fullName: getFieldValue(standardizedData, 'fullName', initialData?.fullName || ''),
      email: getFieldValue(standardizedData, 'email', initialData?.email || ''),
      mobile: getFieldValue(standardizedData, 'mobile', initialData?.mobile || ''),
      birthday: getFieldValue(standardizedData, 'birthday', initialData?.birthday || ''),
      passions: getFieldValue(standardizedData, 'passions', initialData?.passions || ''),
      personality: getFieldValue(standardizedData, 'personality', initialData?.personality || ''),
      techComfortLevel: getFieldValue(standardizedData, 'techComfortLevel', initialData?.techComfortLevel),
      freeTimeActivities: getFieldValue(standardizedData, 'freeTimeActivities', initialData?.freeTimeActivities || ''),
      currentReading: getFieldValue(standardizedData, 'currentReading', initialData?.currentReading || ''),
    },
  });

  // Extract AI metadata from submissionData for Step 1 fields
  useEffect(() => {
    if (submissionData?.aiConfidenceScores?.fieldMetadata?.step1) {
      console.log('📊 Step 1 AI metadata extracted from submissionData:', submissionData.aiConfidenceScores.fieldMetadata.step1);
      setPrefilledMetadata(submissionData.aiConfidenceScores.fieldMetadata.step1);
    } else if (submissionData?.aiConfidenceScores) {
      // Fallback to general aiConfidenceScores if step1 specific metadata not available
      console.log('📊 Step 1 using general AI metadata from submissionData');
      setPrefilledMetadata(submissionData.aiConfidenceScores);
    } else if ((initialData as any)?.aiMetadata) {
      // Fallback to initialData if available (use any to bypass TypeScript type check)
      console.log('📊 Step 1 using AI metadata from initialData');
      setPrefilledMetadata((initialData as any).aiMetadata);
    }
  }, [submissionData, initialData]);

  // Fetch step data and metadata on mount (with retry for GHL data)
  useEffect(() => {
    let retryCount = 0;
    const maxRetries = 3;
    const retryDelay = 2000; // 2 seconds
    let hasShownModal = false;
    
    const fetchStepData = async () => {
      setIsInitialLoading(true);
      
      // Disabled: AI analysis modal - using plain text workflow without modal popups
      // if (!hasPrefilledData && !hasShownModal) {
      //   hasShownModal = true;
      //   setIsAnalysisModalOpen(true);
      //   setAnalysisStage('initializing');
      //   setAnalysisProgress(10);
      //   console.log('🎭 Showing AI analysis modal during Step 1 initialization');
      // }
      
      try {
        const response = await apiRequest(`/api/shared-workflow/${shareToken}/step/1/data`, {
          method: 'GET'
        });
        
        console.log('📋 Step 1 data response:', response);
        
        if (response.stepData) {
          // Update form with ALL step data including contact information
          const stepData = response.stepData;
          let hasData = false;
          const fieldsSet = new Set<keyof PersonalProfile>();
          
          // Check if contact fields are missing
          const missingContactFields = !stepData.fullName && !stepData.email && !stepData.mobile;
          
          // Set contact information explicitly
          if (stepData.fullName) {
            const formattedName = capitalizeName(stepData.fullName);
            form.setValue('fullName', formattedName);
            console.log('✅ Set fullName:', formattedName);
            hasData = true;
            fieldsSet.add('fullName');
          }
          if (stepData.email) {
            form.setValue('email', stepData.email);
            console.log('✅ Set email:', stepData.email);
            hasData = true;
            fieldsSet.add('email');
          }
          if (stepData.mobile) {
            form.setValue('mobile', stepData.mobile);
            console.log('✅ Set mobile:', stepData.mobile);
            hasData = true;
            fieldsSet.add('mobile');
          }
          if (stepData.birthday) {
            form.setValue('birthday', stepData.birthday);
            hasData = true;
            fieldsSet.add('birthday');
          }
          
          // Set AI-analyzed fields
          if (stepData.passions) {
            form.setValue('passions', stepData.passions);
            hasData = true;
            fieldsSet.add('passions');
          }
          if (stepData.personality) {
            form.setValue('personality', stepData.personality);
            hasData = true;
            fieldsSet.add('personality');
          }
          if (stepData.techComfortLevel) {
            form.setValue('techComfortLevel', stepData.techComfortLevel);
            hasData = true;
            fieldsSet.add('techComfortLevel');
          }
          if (stepData.freeTimeActivities) {
            form.setValue('freeTimeActivities', stepData.freeTimeActivities);
            hasData = true;
            fieldsSet.add('freeTimeActivities');
          }
          if (stepData.currentReading) {
            form.setValue('currentReading', stepData.currentReading);
            hasData = true;
            fieldsSet.add('currentReading');
          }
          
          setHasPrefilledData(hasData);
          setPrefilledFields(fieldsSet);
          
          // If contact fields are missing and we haven't exceeded retries, try again
          if (missingContactFields && retryCount < maxRetries) {
            retryCount++;
            console.log(`🔄 Retrying to fetch GHL contact data (attempt ${retryCount}/${maxRetries})...`);
            setTimeout(fetchStepData, retryDelay);
            return; // Don't set isInitialLoading to false yet
          }
        }
        
        if (response.metadata || response.aiMetadata) {
          // Define field mapping from API to frontend
          const fieldMapping: Record<string, string> = {
            passions: 'passionAnalysis',
            personality: 'personalityAnalysis',
            techComfortLevel: 'techComfortAnalysis',
            freeTimeActivities: 'freeTimeAnalysis',
            currentReading: 'currentReadingAnalysis'
          };
          
          // Store data sources for each field
          const dataSources: Record<string, string> = {};
          
          // Start with existing metadata
          const mergedMetadata = { ...response.metadata };
          
          // Normalize AI metadata fields to the expected analysis structure
          Object.entries(fieldMapping).forEach(([apiField, frontendField]) => {
            const apiData = response.aiMetadata?.[apiField];
            if (apiData) {
              // Store the data source for this field
              dataSources[apiField] = apiData.dataSource || 'ai_analysis';
              
              // Normalize confidence from 0-1 to 0-100 if needed
              const normalizedConfidence = typeof apiData.confidence === 'number' && apiData.confidence <= 1 
                ? Math.round(apiData.confidence * 100) 
                : Math.round(apiData.confidence || 0);
              
              // Map to frontend expected structure
              mergedMetadata[frontendField] = {
                sourceQuotes: apiData.details?.sourceQuotes || [],
                summary: apiData.summary,
                confidence: normalizedConfidence,
                analysisPrompt: apiData.details?.analysisPrompt,
                aiModel: apiData.details?.aiModel,
                aiProvider: apiData.details?.aiProvider,
                analysisTimestamp: apiData.details?.analysisTimestamp,
                logicSummary: apiData.details?.logicSummary,
                transcript: apiData.details?.transcript,
                dataSource: apiData.dataSource || 'ai_analysis'  // Store source for later use
              };
            }
          });
          
          // Store the data sources in metadata for later retrieval
          mergedMetadata.dataSources = dataSources;
          setPrefilledMetadata(mergedMetadata);
        }
        
        // Track field analysis for Sentry
        trackStepLoad(1, shareToken, response.stepData || {}, response.metadata, {
          meetingId: response.meetingId,
          ghlContactId: response.ghlContactId,
          hasTranscript: response.hasTranscript || false,
          ghlData: response.ghlData,
          shareCreatedAt: response.shareCreatedAt
        });
        
        // Update modal progress for successful load
        if (hasShownModal) {
          setAnalysisStage('complete');
          setAnalysisProgress(100);
          setTimeout(() => {
            setIsAnalysisModalOpen(false);
          }, 1500);
        }
      } catch (error) {
        console.log('No existing step data found:', error);
        
        // Show error in modal if it's open
        if (hasShownModal) {
          setAnalysisError('Unable to load pre-filled data. Please fill in the form manually.');
          setAnalysisStage('complete');
          
          // Keep modal open briefly to show error
          setTimeout(() => {
            setIsAnalysisModalOpen(false);
            setAnalysisError(null);
          }, 3000);
        }
        
        // Track even when no data is found to catch missing fields
        trackStepLoad(1, shareToken, {}, {}, {
          hasTranscript: false
        });
      } finally {
        setIsInitialLoading(false);
      }
    };

    fetchStepData();
  }, [shareToken, form]);

  // Watch for form changes and auto-save with debouncing to prevent blinking
  const watchedData = form.watch();
  const [debouncedData, setDebouncedData] = useState(watchedData);
  
  // Memoize watched field values to prevent excessive re-renders
  const watchedFullName = useMemo(() => form.watch('fullName'), [watchedData.fullName]);
  const watchedEmail = useMemo(() => form.watch('email'), [watchedData.email]);
  const watchedMobile = useMemo(() => form.watch('mobile'), [watchedData.mobile]);
  const watchedPassions = useMemo(() => form.watch('passions'), [watchedData.passions]);
  const watchedPersonality = useMemo(() => form.watch('personality'), [watchedData.personality]);
  const watchedTechLevel = useMemo(() => form.watch('techComfortLevel'), [watchedData.techComfortLevel]);
  const watchedFreeTime = useMemo(() => form.watch('freeTimeActivities'), [watchedData.freeTimeActivities]);
  const watchedReading = useMemo(() => form.watch('currentReading'), [watchedData.currentReading]);
  
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedData(watchedData);
    }, 500); // Debounce for 500ms to prevent blinking
    
    return () => clearTimeout(timer);
  }, [watchedData]);
  
  useEffect(() => {
    const validData = personalProfileSchema.partial().safeParse(debouncedData);
    if (validData.success) {
      onDataChange(validData.data);
    }
  }, [debouncedData, onDataChange]);

  // Apply AI suggestions when available (but not contact information)
  useEffect(() => {
    if (aiSuggestions && !hasAiAnalyzed) {
      Object.entries(aiSuggestions).forEach(([key, value]) => {
        if (value && key !== 'fullName' && key !== 'email' && key !== 'mobile') {
          const currentValue = form.getValues(key as keyof PersonalProfile);
          if (!currentValue) {
            form.setValue(key as keyof PersonalProfile, value as any);
          }
        }
      });
      setHasAiAnalyzed(true);
    }
  }, [aiSuggestions, form, hasAiAnalyzed]);

  // Also handle initialData when it becomes available
  useEffect(() => {
    if (initialData && Object.keys(initialData).length > 0) {
      console.log('📋 Applying initialData:', initialData);
      const fieldsSet = new Set<keyof PersonalProfile>();
      
      // Set contact information from initialData
      if (initialData.fullName) {
        form.setValue('fullName', initialData.fullName);
        console.log('✅ Set fullName from initialData:', initialData.fullName);
        fieldsSet.add('fullName');
      }
      if (initialData.email) {
        form.setValue('email', initialData.email);
        console.log('✅ Set email from initialData:', initialData.email);
        fieldsSet.add('email');
      }
      if (initialData.mobile) {
        form.setValue('mobile', initialData.mobile);
        console.log('✅ Set mobile from initialData:', initialData.mobile);
        fieldsSet.add('mobile');
      }
      if (initialData.birthday) {
        form.setValue('birthday', initialData.birthday);
        fieldsSet.add('birthday');
      }
      
      // Set other fields as well
      if (initialData.passions) {
        form.setValue('passions', initialData.passions);
        fieldsSet.add('passions');
      }
      if (initialData.personality) {
        form.setValue('personality', initialData.personality);
        fieldsSet.add('personality');
      }
      if (initialData.techComfortLevel) {
        form.setValue('techComfortLevel', initialData.techComfortLevel);
        fieldsSet.add('techComfortLevel');
      }
      if (initialData.freeTimeActivities) {
        form.setValue('freeTimeActivities', initialData.freeTimeActivities);
        fieldsSet.add('freeTimeActivities');
      }
      if (initialData.currentReading) {
        form.setValue('currentReading', initialData.currentReading);
        fieldsSet.add('currentReading');
      }
      
      // Update prefilled fields state
      if (fieldsSet.size > 0) {
        setPrefilledFields(prev => new Set([...Array.from(prev), ...Array.from(fieldsSet)]));
        setHasPrefilledData(true);
      }
    }
  }, [initialData, form]);

  // Poll for AI analysis updates when analysis is in progress
  useEffect(() => {
    // Only poll if we have a share token and AI analysis is in progress
    if (!shareToken || !aiAnalysisMetadata?.analysisStatus) return;
    
    if (aiAnalysisMetadata.analysisStatus === 'analyzing') {
      console.log('🔄 Starting polling for AI analysis updates');
      const pollInterval = setInterval(async () => {
        try {
          const response = await apiRequest(`/api/shared-workflow/${shareToken}/step/1/analysis-status`, {
            method: 'GET'
          });
          
          if (response.status === 'completed') {
            console.log('✅ AI analysis completed, updating fields and metadata');
            
            // Update form fields with new data
            if (response.updatedFields?.passions && !form.getValues('passions')) {
              form.setValue('passions', response.updatedFields.passions);
              setPrefilledFields(prev => new Set([...Array.from(prev), 'passions']));
            }
            if (response.updatedFields?.personality && !form.getValues('personality')) {
              form.setValue('personality', response.updatedFields.personality);
              setPrefilledFields(prev => new Set([...Array.from(prev), 'personality']));
            }
            if (response.updatedFields?.techComfortLevel && !form.getValues('techComfortLevel')) {
              form.setValue('techComfortLevel', response.updatedFields.techComfortLevel);
              setPrefilledFields(prev => new Set([...Array.from(prev), 'techComfortLevel']));
            }
            if (response.updatedFields?.freeTimeActivities && !form.getValues('freeTimeActivities')) {
              form.setValue('freeTimeActivities', response.updatedFields.freeTimeActivities);
              setPrefilledFields(prev => new Set([...Array.from(prev), 'freeTimeActivities']));
            }
            if (response.updatedFields?.currentReading && !form.getValues('currentReading')) {
              form.setValue('currentReading', response.updatedFields.currentReading);
              setPrefilledFields(prev => new Set([...Array.from(prev), 'currentReading']));
            }
            
            // Update metadata for brain icons if provided
            if (response.aiMetadata) {
              console.log('📊 Updating AI metadata for brain icons:', response.aiMetadata);
              
              // Map field metadata to the frontend expected structure
              const fieldMapping: Record<string, string> = {
                passions: 'passionAnalysis',
                personality: 'personalityAnalysis',
                tech_comfort_level: 'techComfortAnalysis',
                free_time_activities: 'freeTimeAnalysis',
                current_reading: 'currentReadingAnalysis'
              };
              
              const dataSources: Record<string, string> = {};
              const updatedPrefilledMetadata: PrefilledMetadata = { ...prefilledMetadata };
              
              // Process each metadata field
              Object.entries(fieldMapping).forEach(([apiField, frontendField]) => {
                const apiData = response.aiMetadata?.[apiField];
                if (apiData) {
                  // Store the data source for this field
                  dataSources[apiField] = apiData.dataSource || 'ai_analysis';
                  
                  // Normalize confidence from 0-1 to 0-100 if needed
                  const normalizedConfidence = typeof apiData.confidence === 'number' && apiData.confidence <= 1 
                    ? Math.round(apiData.confidence * 100) 
                    : Math.round(apiData.confidence || 0);
                  
                  // Map to frontend expected structure
                  updatedPrefilledMetadata[frontendField] = {
                    sourceQuotes: apiData.details?.sourceQuotes || [],
                    summary: apiData.summary,
                    confidence: normalizedConfidence,
                    analysisPrompt: apiData.details?.analysisPrompt,
                    aiModel: apiData.details?.aiModel,
                    aiProvider: apiData.details?.aiProvider,
                    analysisTimestamp: apiData.details?.analysisTimestamp,
                    logicSummary: apiData.details?.logicSummary,
                    transcript: apiData.details?.transcript,
                    dataSource: apiData.dataSource || 'ai_analysis'
                  };
                }
              });
              
              // Store the data sources in metadata for later retrieval
              updatedPrefilledMetadata.dataSources = dataSources;
              
              // Update prefilled metadata with new AI analysis data
              setPrefilledMetadata(updatedPrefilledMetadata);
              
              // Also update AI analysis metadata for status tracking
              setAiAnalysisMetadata({
                ...aiAnalysisMetadata,
                ...response.aiMetadata,
                analysisStatus: 'completed',
                analysisTimestamp: response.timestamp,
                confidence: response.confidence
              });
            } else {
              // Update metadata to stop polling even if no metadata provided
              setAiAnalysisMetadata({
                ...aiAnalysisMetadata,
                analysisStatus: 'completed',
                analysisTimestamp: response.timestamp,
                confidence: response.confidence
              });
            }
            
            clearInterval(pollInterval);
          } else if (response.status === 'failed') {
            console.log('❌ AI analysis failed');
            setAiAnalysisMetadata({
              ...aiAnalysisMetadata,
              analysisStatus: 'failed'
            });
            clearInterval(pollInterval);
          }
        } catch (error) {
          console.error('Failed to poll analysis status:', error);
        }
      }, 1500); // Poll every 1.5 seconds for faster updates
      
      // Clean up interval on unmount
      return () => clearInterval(pollInterval);
    }
  }, [shareToken, aiAnalysisMetadata?.analysisStatus, form, aiAnalysisMetadata]);

  // Helper function to determine data source
  const getDataSource = (fieldName: string): 'ai_analysis' | 'ai_transcript' | 'ghl_crm' | 'manual_entry' | 'unknown' => {
    // Check if we have stored data source from normalization
    const dataSources = (prefilledMetadata as any).dataSources;
    if (dataSources && dataSources[fieldName]) {
      return dataSources[fieldName] as 'ai_analysis' | 'ai_transcript' | 'ghl_crm' | 'manual_entry' | 'unknown';
    }
    
    // Check if field was filled by AI from transcript
    // Handle special field name mappings for analysis keys
    let analysisKey: keyof PrefilledMetadata;
    if (fieldName === 'techComfortLevel') {
      analysisKey = 'techComfortAnalysis';
    } else if (fieldName === 'freeTimeActivities') {
      analysisKey = 'freeTimeAnalysis';
    } else if (fieldName === 'currentReading') {
      analysisKey = 'currentReadingAnalysis';
    } else {
      analysisKey = `${fieldName}Analysis` as keyof PrefilledMetadata;
    }
    
    const fieldAnalysis = prefilledMetadata[analysisKey] as any;
    if (fieldAnalysis?.sourceQuotes?.length > 0) {
      // Use the dataSource from the analysis object if available
      return fieldAnalysis.dataSource || 'ai_analysis';
    }
    
    // Check if field was prefilled from GHL
    if (prefilledMetadata.prefilledFrom && prefilledMetadata.prefilledFrom !== 'none' && 
        prefilledMetadata.prefilledFields?.includes(fieldName)) {
      return 'ghl_crm';
    }
    
    // Check if field has value but no clear source
    const value = form.watch(fieldName as keyof PersonalProfile);
    if (value && (typeof value === 'string' ? value.length > 0 : true)) {
      return 'manual_entry';
    }
    
    return 'unknown';
  };

  // Helper function to get AI field data for passion field
  const getPassionFieldData = () => {
    const hasValue = (watchedPassions?.length || 0) > 5;
    const hasAnalysis = prefilledMetadata.passionAnalysis?.sourceQuotes && 
                       prefilledMetadata.passionAnalysis.sourceQuotes.length > 0;
    const dataSource = getDataSource('passions');
    
    if (hasAnalysis) {
      return {
        hasAnalysis: true,
        confidence: (prefilledMetadata.passionAnalysis as any)?.confidence || 0,
        evidence: prefilledMetadata.passionAnalysis?.sourceQuotes,
        analysisType: 'passion' as const,
        summary: prefilledMetadata.passionAnalysis?.summary,
        analysisPrompt: prefilledMetadata.passionAnalysis?.analysisPrompt,
        aiModel: prefilledMetadata.passionAnalysis?.aiModel,
        aiProvider: prefilledMetadata.passionAnalysis?.aiProvider,
        analysisTimestamp: prefilledMetadata.passionAnalysis?.analysisTimestamp,
        details: {
          analysisPrompt: prefilledMetadata.passionAnalysis?.analysisPrompt,
          transcript: (prefilledMetadata.passionAnalysis as any)?.transcript,
          sourceQuotes: prefilledMetadata.passionAnalysis?.sourceQuotes,
          aiModel: prefilledMetadata.passionAnalysis?.aiModel,
          aiProvider: prefilledMetadata.passionAnalysis?.aiProvider,
          analysisTimestamp: prefilledMetadata.passionAnalysis?.analysisTimestamp,
          logicSummary: (prefilledMetadata.passionAnalysis as any)?.logicSummary
        },
        shareToken,
        fieldPath: 'personalProfile.passions',
        fieldName: 'Passions & Interests',
        fieldValue: watchedPassions || '',
        currentValue: watchedPassions || '',
        dataSource: dataSource as 'ai_analysis' | 'ai_transcript' | 'ghl_crm' | 'manual_entry' | 'unknown',  // Use actual dataSource from API
      };
    }
    
    // Data from another source
    let notAnalyzedReason = '';
    if (dataSource === 'ghl_crm') {
      notAnalyzedReason = `This data was pre-filled from your GoHighLevel contact record (${
        prefilledMetadata.prefilledFrom === 'ghl_linked' ? 'linked account' : 'auto-matched'
      }). It was not extracted from the meeting transcript.`;
    } else if (dataSource === 'manual_entry') {
      notAnalyzedReason = 'This value was manually entered and was not extracted from the meeting transcript.';
    } else if (!hasValue) {
      notAnalyzedReason = 'This topic was not discussed in the meeting transcript. You can manually add this information.';
    }
    
    return {
      hasAnalysis: false,
      confidence: 0,
      evidence: [],
      analysisType: 'passion' as const,
      summary: '',
      shareToken,
      fieldPath: 'personalProfile.passions',
      fieldName: 'Passions & Interests',
      fieldValue: watchedPassions || '',
      currentValue: watchedPassions || '',
      dataSource,
      notAnalyzedReason,
    };
  };

  const handleAiAnalyze = () => {
    if (onAiAnalyze) {
      onAiAnalyze();
    }
  };

  const onSubmit = async (data: PersonalProfile) => {
    onDataChange(data);
    
    // Disabled: AI analysis modal for Step 2 - using plain text workflow
    // setIsAnalysisModalOpen(true);
    // setAnalysisStage('analyzing');
    // setAnalysisProgress(20);
    // setAnalysisError(null);
    console.log('🚀 Step 1 complete, showing analysis modal for Step 2 preparation');
    
    // Small delay to show modal before navigation
    await new Promise(resolve => setTimeout(resolve, 500));
    
    try {
      onNext();
      
      // Keep modal open for a bit during transition
      setTimeout(() => {
        setIsAnalysisModalOpen(false);
      }, 2000);
    } catch (error) {
      console.error('Error during step completion:', error);
      setAnalysisError('An error occurred. Your data has been saved and you can continue.');
      setTimeout(() => {
        setIsAnalysisModalOpen(false);
        onNext(); // Still navigate even if there's an error
      }, 3000);
    }
  };

  const isFormValid = form.formState.isValid;
  const requiredFieldsComplete = form.watch('fullName') && form.watch('email') && form.watch('mobile');

  // Show loading skeleton while fetching initial data
  if (isInitialLoading) {
    return (
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="text-center space-y-2">
          <div className="flex items-center justify-center gap-2">
            <h2 className="text-2xl font-bold text-gray-900">Personal Profile</h2>
            <div className="w-5 h-5 bg-blue-500 rounded-full"></div>
          </div>
          <p className="text-gray-600">Loading your information...</p>
        </div>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="space-y-2">
                <Skeleton className="h-5 w-32" />
                <Skeleton className="h-4 w-48" />
              </div>
              <Skeleton className="h-9 w-28" />
            </div>
          </CardHeader>
          
          <CardContent>
            <div className="space-y-4">
              {/* Name field skeleton */}
              <div className="space-y-2">
                <Skeleton className="h-4 w-20" />
                <Skeleton className="h-10 w-full" />
              </div>
              
              {/* Email and Phone field skeletons */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Skeleton className="h-4 w-24" />
                  <Skeleton className="h-10 w-full" />
                </div>
                <div className="space-y-2">
                  <Skeleton className="h-4 w-20" />
                  <Skeleton className="h-10 w-full" />
                </div>
              </div>
              
              {/* AI-Enhanced fields skeleton */}
              <div className="space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-24 w-full" />
              </div>
              
              <div className="space-y-2">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-24 w-full" />
              </div>
            </div>
          </CardContent>
        </Card>
        
        <div className="flex items-center justify-center gap-2 text-gray-500">
          <Loader2 className="w-4 h-4 animate-spin" />
          <span className="text-sm">Preparing your personalized form...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="text-center space-y-2">
        <div className="flex items-center justify-center gap-2">
          <h2 className="text-2xl font-bold text-gray-900">Personal Profile</h2>
          <div className="w-5 h-5 bg-blue-500 rounded-full"></div>
        </div>
        <p className="text-gray-600">
          {hasPrefilledData 
            ? "We've pre-filled information from your meeting. Please review and confirm the details below."
            : "Let's start by confirming your personal information. We'll use AI to extract additional insights from your meeting."}
        </p>
      </div>

      {hasPrefilledData && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 flex items-start gap-2">
          <CheckCircle className="w-5 h-5 text-blue-600 mt-0.5" />
          <div className="text-sm text-blue-900">
            <p className="font-medium">Information Pre-filled</p>
            <p className="text-blue-700">Fields marked with a blue indicator were automatically extracted from your meeting. Please verify their accuracy.</p>
          </div>
        </div>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg">Contact Information</CardTitle>
              <CardDescription>Please verify and complete your details</CardDescription>
            </div>
            {onAiAnalyze && (
              <Button
                variant="outline"
                size="sm"
                onClick={handleAiAnalyze}
                disabled={isLoading}
                className="flex items-center gap-2"
              >
                {isLoading ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Sparkles className="w-4 h-4" />
                )}
                AI Analyze All
              </Button>
            )}
          </div>
        </CardHeader>
        
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
              {/* Required Fields */}
              <div className="grid grid-cols-1 gap-4">
                <FormField
                  control={form.control}
                  name="fullName"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex items-center justify-between">
                        <FormLabel className="flex items-center gap-2">
                          Full Name
                          <Badge variant="destructive" className="text-xs">Required</Badge>
                          {prefilledFields.has('fullName') && (
                            <span className="flex items-center gap-1 text-xs text-blue-600">
                              <CheckCircle className="w-3 h-3" />
                              Pre-filled
                            </span>
                          )}
                          {standardizedData && getFieldConfidence(standardizedData, 'fullName') !== undefined && (
                            <FieldConfidenceIndicator
                              confidence={getFieldConfidence(standardizedData, 'fullName')}
                              dataSource={getFieldSource(standardizedData, 'fullName') as any}
                              evidence={standardizedData?.fullName?.evidence}
                              compact={true}
                              showTooltip={true}
                            />
                          )}
                        </FormLabel>
                        <AIFieldIndicator
                          fieldName="Full Name"
                          confidence={0}
                          evidence={[]}
                          dataSource={getDataSource('fullName')}
                          notAnalyzedReason={getDataSource('fullName') === 'ghl_crm' ? 
                            `Pre-filled from GoHighLevel contact record (${prefilledMetadata.prefilledFrom === 'ghl_linked' ? 'linked account' : 'auto-matched'})` : 
                            getDataSource('fullName') === 'manual_entry' ? 'Manually entered' : undefined}
                          currentValue={field.value || ''}
                          shareToken={shareToken}
                          fieldPath="personalProfile.fullName"
                          onVersionRestored={() => {
                            queryClient.invalidateQueries({ queryKey: [`/api/shared-workflow/${shareToken}/step/1/data`] });
                          }}
                        />
                      </div>
                      <FormControl>
                        <div className="relative">
                          <Input 
                            placeholder="Enter your full name" 
                            {...field}
                            className={prefilledFields.has('fullName') ? 'bg-blue-50 border-blue-200' : ''}
                            onBlur={(e) => {
                              const capitalizedValue = capitalizeName(e.target.value);
                              field.onChange(capitalizedValue);
                              field.onBlur(); // Ensure original onBlur is called
                            }}
                          />
                        </div>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <div className="flex items-center justify-between">
                          <FormLabel className="flex items-center gap-2">
                            Email Address
                            <Badge variant="destructive" className="text-xs">Required</Badge>
                            {prefilledFields.has('email') && (
                              <span className="flex items-center gap-1 text-xs text-blue-600">
                                <CheckCircle className="w-3 h-3" />
                                Pre-filled
                              </span>
                            )}
                            {standardizedData && getFieldConfidence(standardizedData, 'email') !== undefined && (
                              <FieldConfidenceIndicator
                                confidence={getFieldConfidence(standardizedData, 'email')}
                                dataSource={getFieldSource(standardizedData, 'email') as any}
                                evidence={standardizedData?.email?.evidence}
                                compact={true}
                                showTooltip={true}
                              />
                            )}
                          </FormLabel>
                          <AIFieldIndicator
                            fieldName="Email Address"
                            confidence={0}
                            evidence={[]}
                            dataSource={getDataSource('email')}
                            notAnalyzedReason={getDataSource('email') === 'ghl_crm' ? 
                              `Pre-filled from GoHighLevel contact record (${prefilledMetadata.prefilledFrom === 'ghl_linked' ? 'linked account' : 'auto-matched'})` : 
                              getDataSource('email') === 'manual_entry' ? 'Manually entered' : undefined}
                            currentValue={field.value || ''}
                            shareToken={shareToken}
                            fieldPath="personalProfile.email"
                            onVersionRestored={() => {
                              queryClient.invalidateQueries({ queryKey: [`/api/shared-workflow/${shareToken}/step/1/data`] });
                            }}
                          />
                        </div>
                        <FormControl>
                          <Input 
                            type="email" 
                            placeholder="your@email.com" 
                            {...field} 
                            className={prefilledFields.has('email') ? 'bg-blue-50 border-blue-200' : ''}
                          />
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
                        <div className="flex items-center justify-between">
                          <FormLabel className="flex items-center gap-2">
                            Mobile Phone
                            <Badge variant="destructive" className="text-xs">Required</Badge>
                            {prefilledFields.has('mobile') && (
                              <span className="flex items-center gap-1 text-xs text-blue-600">
                                <CheckCircle className="w-3 h-3" />
                                Pre-filled
                              </span>
                            )}
                            {standardizedData && getFieldConfidence(standardizedData, 'mobile') !== undefined && (
                              <FieldConfidenceIndicator
                                confidence={getFieldConfidence(standardizedData, 'mobile')}
                                dataSource={getFieldSource(standardizedData, 'mobile') as any}
                                evidence={standardizedData?.mobile?.evidence}
                                compact={true}
                                showTooltip={true}
                              />
                            )}
                          </FormLabel>
                          <AIFieldIndicator
                            fieldName="Mobile Phone"
                            confidence={0}
                            evidence={[]}
                            dataSource={getDataSource('mobile')}
                            notAnalyzedReason={getDataSource('mobile') === 'ghl_crm' ? 
                              `Pre-filled from GoHighLevel contact record (${prefilledMetadata.prefilledFrom === 'ghl_linked' ? 'linked account' : 'auto-matched'})` : 
                              getDataSource('mobile') === 'manual_entry' ? 'Manually entered' : undefined}
                            currentValue={field.value || ''}
                            shareToken={shareToken}
                            fieldPath="personalProfile.mobile"
                            onVersionRestored={() => {
                              queryClient.invalidateQueries({ queryKey: [`/api/shared-workflow/${shareToken}/step/1/data`] });
                            }}
                          />
                        </div>
                        <FormControl>
                          <Input 
                            placeholder="+61 xxx xxx xxx" 
                            {...field}
                            className={prefilledFields.has('mobile') ? 'bg-blue-50 border-blue-200' : ''}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>

                <FormField
                  control={form.control}
                  name="birthday"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Birthday (Optional)</FormLabel>
                      <FormControl>
                        <Input type="date" {...field} value={field.value || ''} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              {/* AI-Enhanced Fields */}
              <div className="border-t pt-4">
                <h4 className="font-medium text-gray-900 mb-3 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-blue-600" />
                  Personal Insights (AI-Enhanced)
                </h4>
                
                {/* Show AI analysis status */}
                {aiAnalysisMetadata?.analysisStatus === 'analyzing' && (
                  <div className="mb-4 p-3 bg-blue-50 border border-blue-200 rounded-lg">
                    <div className="flex items-center gap-2 text-blue-700">
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600"></div>
                      <span className="text-sm font-medium">AI is analyzing your transcript...</span>
                    </div>
                    <p className="text-xs text-blue-600 mt-1">
                      Fields will be automatically filled as analysis completes
                    </p>
                  </div>
                )}
                
                <div className="space-y-4">
                  <FormField
                    control={form.control}
                    name="passions"
                    render={({ field }) => (
                      <div className="flex items-start gap-2">
                        <FormItem className="flex-1">
                          <FormLabel>Passions & Interests</FormLabel>
                          <FormControl>
                            <Textarea 
                              placeholder="What are you passionate about? What drives you?"
                              className="min-h-[80px]"
                              {...field}
                              value={field.value || ''}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                        <div className="pt-6">
                          <AIFieldIndicator
                            {...getPassionFieldData()}
                            onVersionRestored={() => {
                              // Invalidate queries to refresh form data
                              queryClient.invalidateQueries({ queryKey: [`/api/shared-workflow/${shareToken}/step/1/data`] });
                            }}
                          />
                        </div>
                      </div>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="personality"
                    render={({ field }) => (
                      <div className="flex items-start gap-2">
                        <FormItem className="flex-1">
                          <FormLabel>Personality & Communication Style</FormLabel>
                          <FormControl>
                            <Textarea 
                              placeholder="How would you describe your personality and communication style?"
                              className="min-h-[80px]"
                              {...field}
                              value={field.value || ''}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                        <div className="pt-6">
                          <AIFieldIndicator
                            hasAnalysis={!!prefilledMetadata.personalityAnalysis?.sourceQuotes?.length || !!prefilledMetadata.personalityAnalysis?.summary}
                            confidence={(prefilledMetadata.personalityAnalysis as any)?.confidence || 0}
                            evidence={prefilledMetadata.personalityAnalysis?.sourceQuotes}
                            analysisType="personality"
                            summary={prefilledMetadata.personalityAnalysis?.summary}
                            analysisPrompt={prefilledMetadata.personalityAnalysis?.analysisPrompt}
                            aiModel={prefilledMetadata.personalityAnalysis?.aiModel}
                            aiProvider={prefilledMetadata.personalityAnalysis?.aiProvider}
                            analysisTimestamp={prefilledMetadata.personalityAnalysis?.analysisTimestamp}
                            details={{
                              analysisPrompt: prefilledMetadata.personalityAnalysis?.analysisPrompt,
                              transcript: (prefilledMetadata.personalityAnalysis as any)?.transcript,
                              sourceQuotes: prefilledMetadata.personalityAnalysis?.sourceQuotes,
                              aiModel: prefilledMetadata.personalityAnalysis?.aiModel,
                              aiProvider: prefilledMetadata.personalityAnalysis?.aiProvider,
                              analysisTimestamp: prefilledMetadata.personalityAnalysis?.analysisTimestamp,
                              logicSummary: (prefilledMetadata.personalityAnalysis as any)?.logicSummary
                            }}
                            shareToken={shareToken}
                            fieldPath="personalProfile.personality"
                            fieldName="Personality & Communication Style"
                            currentValue={watchedPersonality || ''}
                            dataSource={getDataSource('personality')}
                            onVersionRestored={() => {
                              queryClient.invalidateQueries({ queryKey: [`/api/shared-workflow/${shareToken}/step/1/data`] });
                            }}
                          />
                        </div>
                      </div>
                    )}
                  />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="techComfortLevel"
                      render={({ field }) => (
                        <div className="flex items-start gap-2">
                          <FormItem className="flex-1">
                            <FormLabel>Technology Comfort Level</FormLabel>
                            <Select onValueChange={field.onChange} value={field.value || ''}>
                              <FormControl>
                                <SelectTrigger>
                                  <SelectValue placeholder="Select your tech comfort level" />
                                </SelectTrigger>
                              </FormControl>
                              <SelectContent>
                                <SelectItem value="beginner">Beginner - Need help with basics</SelectItem>
                                <SelectItem value="intermediate">Intermediate - Comfortable with most tools</SelectItem>
                                <SelectItem value="advanced">Advanced - Tech savvy and quick learner</SelectItem>
                                <SelectItem value="expert">Expert - Love learning new tech</SelectItem>
                              </SelectContent>
                            </Select>
                            <FormMessage />
                          </FormItem>
                          <div className="pt-6">
                            <AIFieldIndicator
                              hasAnalysis={!!prefilledMetadata.techComfortAnalysis?.sourceQuotes?.length || !!prefilledMetadata.techComfortAnalysis?.summary}
                              confidence={(prefilledMetadata.techComfortAnalysis as any)?.confidence || 0}
                              evidence={prefilledMetadata.techComfortAnalysis?.sourceQuotes}
                              analysisType="techComfort"
                              summary={prefilledMetadata.techComfortAnalysis?.summary}
                              analysisPrompt={prefilledMetadata.techComfortAnalysis?.analysisPrompt}
                              aiModel={prefilledMetadata.techComfortAnalysis?.aiModel}
                              aiProvider={prefilledMetadata.techComfortAnalysis?.aiProvider}
                              analysisTimestamp={prefilledMetadata.techComfortAnalysis?.analysisTimestamp}
                              details={{
                                analysisPrompt: prefilledMetadata.techComfortAnalysis?.analysisPrompt,
                                transcript: (prefilledMetadata.techComfortAnalysis as any)?.transcript,
                                sourceQuotes: prefilledMetadata.techComfortAnalysis?.sourceQuotes,
                                aiModel: prefilledMetadata.techComfortAnalysis?.aiModel,
                                aiProvider: prefilledMetadata.techComfortAnalysis?.aiProvider,
                                analysisTimestamp: prefilledMetadata.techComfortAnalysis?.analysisTimestamp,
                                logicSummary: (prefilledMetadata.techComfortAnalysis as any)?.logicSummary
                              }}
                              fieldName="Technology Comfort Level"
                              shareToken={shareToken}
                              fieldPath="personalProfile.techComfortLevel"
                              currentValue={watchedTechLevel || ''}
                              dataSource={getDataSource('techComfortLevel')}
                              onVersionRestored={() => {
                                queryClient.invalidateQueries({ queryKey: [`/api/shared-workflow/${shareToken}/step/1/data`] });
                              }}
                            />
                          </div>
                        </div>
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="currentReading"
                      render={({ field }) => (
                        <div className="flex items-start gap-2">
                          <FormItem className="flex-1">
                            <FormLabel>Current Reading/Learning</FormLabel>
                            <FormControl>
                              <Input placeholder="What are you currently reading or learning?" {...field} value={field.value || ''} />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                          <div className="pt-6">
                            <AIFieldIndicator
                              hasAnalysis={!!prefilledMetadata.currentReadingAnalysis?.sourceQuotes?.length || !!prefilledMetadata.currentReadingAnalysis?.summary}
                              confidence={(prefilledMetadata.currentReadingAnalysis as any)?.confidence || 0}
                              evidence={prefilledMetadata.currentReadingAnalysis?.sourceQuotes}
                              analysisType="currentReading"
                              summary={prefilledMetadata.currentReadingAnalysis?.summary}
                              analysisPrompt={(prefilledMetadata.currentReadingAnalysis as any)?.analysisPrompt}
                              aiModel={(prefilledMetadata.currentReadingAnalysis as any)?.aiModel}
                              aiProvider={(prefilledMetadata.currentReadingAnalysis as any)?.aiProvider}
                              analysisTimestamp={(prefilledMetadata.currentReadingAnalysis as any)?.analysisTimestamp}
                              details={{
                                analysisPrompt: (prefilledMetadata.currentReadingAnalysis as any)?.analysisPrompt,
                                transcript: (prefilledMetadata.currentReadingAnalysis as any)?.transcript,
                                sourceQuotes: prefilledMetadata.currentReadingAnalysis?.sourceQuotes,
                                aiModel: (prefilledMetadata.currentReadingAnalysis as any)?.aiModel,
                                aiProvider: (prefilledMetadata.currentReadingAnalysis as any)?.aiProvider,
                                analysisTimestamp: (prefilledMetadata.currentReadingAnalysis as any)?.analysisTimestamp,
                                logicSummary: (prefilledMetadata.currentReadingAnalysis as any)?.logicSummary
                              }}
                              shareToken={shareToken}
                              fieldPath="personalProfile.currentReading"
                              fieldName="Current Reading/Learning"
                              currentValue={watchedReading || ''}
                              dataSource={getDataSource('currentReading')}
                              onVersionRestored={() => {
                                queryClient.invalidateQueries({ queryKey: [`/api/shared-workflow/${shareToken}/step/1/data`] });
                              }}
                            />
                          </div>
                        </div>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="freeTimeActivities"
                    render={({ field }) => (
                      <div className="flex items-start gap-2">
                        <FormItem className="flex-1">
                          <FormLabel>Free Time Activities</FormLabel>
                          <FormControl>
                            <Textarea 
                              placeholder="What do you enjoy doing in your free time?"
                              className="min-h-[60px]"
                              {...field}
                              value={field.value || ''}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                        <div className="pt-6">
                          <AIFieldIndicator
                            hasAnalysis={!!prefilledMetadata.freeTimeAnalysis?.sourceQuotes?.length || !!prefilledMetadata.freeTimeAnalysis?.summary}
                            confidence={(prefilledMetadata.freeTimeAnalysis as any)?.confidence || 0}
                            evidence={prefilledMetadata.freeTimeAnalysis?.sourceQuotes || []}
                            analysisType="freeTime"
                            summary={prefilledMetadata.freeTimeAnalysis?.summary}
                            analysisPrompt={(prefilledMetadata.freeTimeAnalysis as any)?.analysisPrompt}
                            aiModel={(prefilledMetadata.freeTimeAnalysis as any)?.aiModel}
                            aiProvider={(prefilledMetadata.freeTimeAnalysis as any)?.aiProvider}
                            analysisTimestamp={(prefilledMetadata.freeTimeAnalysis as any)?.analysisTimestamp}
                            details={{
                              analysisPrompt: (prefilledMetadata.freeTimeAnalysis as any)?.analysisPrompt,
                              transcript: (prefilledMetadata.freeTimeAnalysis as any)?.transcript,
                              sourceQuotes: prefilledMetadata.freeTimeAnalysis?.sourceQuotes,
                              aiModel: (prefilledMetadata.freeTimeAnalysis as any)?.aiModel,
                              aiProvider: (prefilledMetadata.freeTimeAnalysis as any)?.aiProvider,
                              analysisTimestamp: (prefilledMetadata.freeTimeAnalysis as any)?.analysisTimestamp,
                              logicSummary: (prefilledMetadata.freeTimeAnalysis as any)?.logicSummary
                            }}
                            shareToken={shareToken}
                            fieldPath="personalProfile.freeTimeActivities"
                            fieldName="Free Time Activities"
                            currentValue={watchedFreeTime || ''}
                            dataSource={getDataSource('freeTimeActivities')}
                            onVersionRestored={() => {
                              queryClient.invalidateQueries({ queryKey: [`/api/shared-workflow/${shareToken}/step/1/data`] });
                            }}
                          />
                        </div>
                      </div>
                    )}
                  />
                </div>
              </div>

              {/* Progress Indicator */}
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">Step 1 Progress:</span>
                  <div className="flex items-center gap-2">
                    {requiredFieldsComplete ? (
                      <span className="flex items-center gap-1 text-green-600">
                        <CheckCircle className="w-4 h-4" />
                        Required fields complete
                      </span>
                    ) : (
                      <span className="text-gray-500">
                        {[watchedFullName, watchedEmail, watchedMobile].filter(Boolean).length}/3 required fields
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex justify-end pt-4">
                <Button 
                  type="submit" 
                  disabled={!requiredFieldsComplete}
                  className="px-8"
                >
                  Continue to Business Profile
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
      
      {/* AI Analysis Progress Modal - Disabled for plain text workflow */}
      {/* <AIAnalysisProgressModal
        isOpen={isAnalysisModalOpen}
        onClose={() => {
          // Don't allow closing during initial loading
          if (!isInitialLoading) {
            setIsAnalysisModalOpen(false);
            setAnalysisError(null);
          }
        }}
        analysisProgress={analysisProgress}
        analysisStage={analysisStage}
        error={analysisError}
      /> */}
    </div>
  );
}