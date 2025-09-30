// Step 2: Business Core component for 6-step shared analysis workflow
import { useState, useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Loader2, Sparkles, Plus, X, Globe, Building } from 'lucide-react';
import { FormFieldWithAI, BusinessCoreAnalysisField } from '@/components/ui/form-field-with-ai';
import { SmartIndustryMultiSelector } from '@/components/ui/smart-industry-multi-selector';
import { SmartClientTypeSelector } from '@/components/ui/smart-client-type-selector';
import { SmartSoftwareToolSelector } from '@/components/ui/smart-software-tool-selector';
import { AIFieldIndicator } from '@/components/ui/ai-field-indicator';
import { FieldConfidenceIndicator } from '@/components/ui/field-confidence-indicator';
import { businessCoreSchema, BusinessCore, ContactPrefillResponse } from '../../../../shared/types/sharedAnalysisWorkflow';
import { apiRequest } from '@/lib/queryClient';
import { 
  isStandardizedFormat, 
  getFieldValue, 
  getFieldConfidence, 
  getFieldSource,
  getFieldTooltip,
  getConfidenceColorClass,
  formatConfidence
} from '@/lib/standardizedFieldUtils';
import { SharedAnalysisLogger as log } from '@/utils/logger';
import { trackStepLoad } from '@/utils/fieldAnalysisTracking';
import { AIAnalysisProgressModal } from './AIAnalysisProgressModal';
import { mapToValidIndustryType, getIndustryFromCompanyName } from '../../../../shared/industryMapping';
import * as Sentry from '@sentry/react';

interface StepBusinessCoreProps {
  shareToken: string;
  meetingId?: number;
  initialData?: Partial<BusinessCore>;
  standardizedData?: any;
  submissionData?: any;  // Contains aiConfidenceScores for analysis status
  onDataChange: (data: Partial<BusinessCore>) => void;
  onNext: () => void;
  onBack: () => void;
  onAiAnalyze?: () => void;
  isLoading?: boolean;
  aiSuggestions?: Partial<BusinessCore>;
}

export function StepBusinessCore({
  shareToken,
  meetingId,
  initialData,
  standardizedData,
  submissionData,
  onDataChange,
  onNext,
  onBack,
  onAiAnalyze,
  isLoading = false,
  aiSuggestions
}: StepBusinessCoreProps) {
  const [socialPages, setSocialPages] = useState<string[]>(initialData?.socialPages || []);
  const [primaryClientTypes, setPrimaryClientTypes] = useState<string[]>(initialData?.primaryClientTypes || []);
  const [coreCompanyValues, setCoreCompanyValues] = useState<string[]>(initialData?.coreCompanyValues || []);
  const [currentSoftwareTools, setCurrentSoftwareTools] = useState<string[]>(initialData?.currentSoftwareTools || []);
  const [hasAutoTriggered, setHasAutoTriggered] = useState(false);
  const [aiAnalysisMetadata, setAiAnalysisMetadata] = useState<any>(null);
  const queryClient = useQueryClient();
  
  // Generate a unique key based on the data content to force form re-render
  const [formKey, setFormKey] = useState(() => {
    // Create initial key based on whether we have significant data
    const hasSignificantData = 
      (initialData?.primaryClientTypes?.length ?? 0) > 0 ||
      (initialData?.coreCompanyValues?.length ?? 0) > 0 ||
      (initialData?.currentSoftwareTools?.length ?? 0) > 0 ||
      initialData?.website ||
      initialData?.businessDescription;
    return hasSignificantData ? `form-${Date.now()}` : 'form-initial';
  });
  
  // AI Analysis Progress Modal state
  const [isAnalysisModalOpen, setIsAnalysisModalOpen] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [analysisStage, setAnalysisStage] = useState<'initializing' | 'analyzing' | 'extracting' | 'finalizing' | 'complete'>('initializing');
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [aiSuggestionsApplied, setAiSuggestionsApplied] = useState(false);
  const [waitingForFieldPopulation, setWaitingForFieldPopulation] = useState(false);
  const [waitStartTime, setWaitStartTime] = useState<number | null>(null);

  // Extract AI metadata from submissionData for Step 2 fields
  useEffect(() => {
    console.log('📊 [Step 2] Checking for AI metadata:', {
      hasSubmissionData: !!submissionData,
      hasAiConfidenceScores: !!submissionData?.aiConfidenceScores,
      hasFieldMetadata: !!submissionData?.aiConfidenceScores?.fieldMetadata,
      hasStep2Metadata: !!submissionData?.aiConfidenceScores?.fieldMetadata?.step2,
      submissionDataKeys: submissionData ? Object.keys(submissionData) : [],
      aiConfidenceScoresKeys: submissionData?.aiConfidenceScores ? Object.keys(submissionData.aiConfidenceScores) : []
    });
    
    if (submissionData?.aiConfidenceScores?.fieldMetadata?.step2) {
      console.log('📊 [Step 2] AI metadata extracted from fieldMetadata.step2:', submissionData.aiConfidenceScores.fieldMetadata.step2);
      setAiAnalysisMetadata(submissionData.aiConfidenceScores.fieldMetadata.step2);
    } else if (submissionData?.aiConfidenceScores?.step2) {
      // Try direct step2 property
      console.log('📊 [Step 2] AI metadata extracted from aiConfidenceScores.step2:', submissionData.aiConfidenceScores.step2);
      setAiAnalysisMetadata(submissionData.aiConfidenceScores.step2);
    } else if (submissionData?.aiConfidenceScores) {
      // Fallback to general aiConfidenceScores if step2 specific metadata not available
      console.log('📊 [Step 2] Using general AI metadata from submissionData:', submissionData.aiConfidenceScores);
      setAiAnalysisMetadata(submissionData.aiConfidenceScores);
    } else if ((initialData as any)?.aiMetadata) {
      // Fallback to initialData if available
      console.log('📊 [Step 2] Using AI metadata from initialData:', (initialData as any).aiMetadata);
      setAiAnalysisMetadata((initialData as any).aiMetadata);
    } else {
      console.log('📊 [Step 2] No AI metadata found');
    }
  }, [submissionData, initialData]);

  // Helper function to get AI analysis data for a specific field
  const getAIFieldData = (fieldName: string) => {
    // Check if comprehensive analysis has been triggered from submission data
    const analysisStatus = submissionData?.aiConfidenceScores?.analysisStatus;
    const comprehensiveAnalysisCompleted = submissionData?.aiConfidenceScores?.comprehensiveAnalysisCompleted;
    const analysisSource = submissionData?.aiConfidenceScores?.analysisSource;
    
    // Check for enhanced industry detection metadata
    if (fieldName === 'industryType' && submissionData?.aiConfidenceScores?.industryAnalysis) {
      const industryAnalysis = submissionData.aiConfidenceScores.industryAnalysis;
      
      // Extract metadata if available
      const metadata = industryAnalysis.metadata || {};
      const sources = metadata.sources || [];
      const confidence = industryAnalysis.confidence || 0;
      
      // Build evidence from source quotes - FIXED: Using 'quote' instead of 'text'
      const formattedEvidence = industryAnalysis.sourceQuotes?.map((quote: any) => ({
        quote: quote.quote,  // Fixed: Using 'quote' property
        speaker: quote.speaker || 'Participant',
        timestamp: quote.timestamp,
        reasoning: quote.reasoning || quote.reason,
        confidence: quote.confidence
      })) || [];
      
      return {
        hasEvidence: formattedEvidence.length > 0,
        isAnalyzing: false,
        isTranscriptBased: sources.some((s: any) => s.type === 'transcript'),
        evidenceCount: formattedEvidence.length,
        confidence: confidence * 100, // Convert to percentage
        dataSource: 'ai_analysis' as const,
        source: `Industry Detection (${sources.map((s: any) => s.type).join(', ')})`,
        evidence: formattedEvidence,
        aiModel: industryAnalysis.model || industryAnalysis.aiModel,
        aiProvider: industryAnalysis.provider || industryAnalysis.aiProvider,
        summary: industryAnalysis.summary,
        // CRITICAL: Include details structure for AIFieldIndicator
        details: {
          sourceQuotes: formattedEvidence,
          analysisPrompt: industryAnalysis.analysisPrompt,
          aiModel: industryAnalysis.model || industryAnalysis.aiModel,
          aiProvider: industryAnalysis.provider || industryAnalysis.aiProvider,
          analysisTimestamp: industryAnalysis.analysisTimestamp,
          logicSummary: industryAnalysis.logicSummary || industryAnalysis.summary,
          confidence: confidence * 100
        }
      };
    }
    
    // Helper to check if field was prefilled from GHL
    const isGHLPrefilled = (field: string): boolean => {
      // First check if we have field-specific metadata in aiConfidenceScores
      const fieldMetadata = submissionData?.aiConfidenceScores?.[field];
      if (fieldMetadata && fieldMetadata.dataSource === 'ghl_crm') {
        return true;
      }
      
      // Check if we have GHL contact data and it includes this field
      if (contactData?.success && (contactData as any)?.data) {
        const data = (contactData as any).data;
        switch(field) {
          case 'website':
            return !!data.website;
          case 'businessDescription':
            return !!(data.businessDescription || data.companyName);
          case 'industryType':
            return !!data.industryType;
          case 'businessRunningLength':
            return !!data.businessRunningLength;
          default:
            return false;
        }
      }
      
      // Fallback check for legacy prefilledFields array
      if (submissionData?.aiConfidenceScores?.prefilledFrom && submissionData.aiConfidenceScores.prefilledFrom !== 'none') {
        const prefilledFields = submissionData.aiConfidenceScores.prefilledFields || [];
        return prefilledFields.includes(field);
      }
      return false;
    };
    
    // Check if we have field-specific GHL metadata first
    const fieldMetadata = submissionData?.aiConfidenceScores?.[fieldName];
    if (fieldMetadata && fieldMetadata.dataSource === 'ghl_crm') {
      return {
        confidence: fieldMetadata.confidence || 80,
        evidence: fieldMetadata.evidence || [],
        summary: fieldMetadata.summary || 'Data synced from GoHighLevel CRM',
        fieldValue: fieldMetadata.fieldValue,
        aiProvider: fieldMetadata.aiProvider || 'ghl_crm',
        aiModel: fieldMetadata.aiModel || 'ghl_sync',
        analysisTimestamp: fieldMetadata.analysisTimestamp,
        dataSource: 'ghl_crm' as const
      };
    }
    
    // If field was prefilled from GHL and no AI analysis exists yet
    if (isGHLPrefilled(fieldName) && !aiAnalysisMetadata) {
      const ghlSource = submissionData?.aiConfidenceScores?.prefilledFrom || 'ghl';
      return {
        confidence: 0,
        evidence: [],
        summary: '',
        notAnalyzedReason: `Pre-filled from GoHighLevel contact record${ghlSource === 'ghl_linked' ? ' (linked account)' : ghlSource === 'ghl_matched' ? ' (auto-matched)' : ''}`,
        dataSource: 'ghl_crm' as const
      };
    }
    
    // If no aiAnalysisMetadata yet, check if analysis has been triggered
    if (!aiAnalysisMetadata) {
      // If analysis is in progress or completed, show as AI-analyzed
      if (analysisStatus === 'in_progress' || analysisStatus === 'completed' || 
          comprehensiveAnalysisCompleted || analysisSource === 'comprehensive_init') {
        return {
          confidence: 0,
          evidence: [],
          summary: analysisStatus === 'in_progress' 
            ? 'AI analysis in progress. Data will appear shortly...'
            : 'AI analysis completed. Waiting for evidence data to load...',
          notAnalyzedReason: analysisStatus === 'in_progress'
            ? 'Analysis is currently processing in the background.'
            : 'Analysis completed but evidence details are still loading.',
          dataSource: 'ai_transcript' as const  // Mark as AI even while loading
        };
      }
      
      // Check again for GHL prefilling when no analysis
      if (isGHLPrefilled(fieldName)) {
        const ghlSource = submissionData?.aiConfidenceScores?.prefilledFrom || 'ghl';
        return {
          confidence: 0,
          evidence: [],
          summary: '',
          notAnalyzedReason: `Pre-filled from GoHighLevel contact record${ghlSource === 'ghl_linked' ? ' (linked account)' : ghlSource === 'ghl_matched' ? ' (auto-matched)' : ''}`,
          dataSource: 'ghl_crm' as const
        };
      }
      
      // No analysis has been triggered yet
      return { 
        confidence: 0, 
        evidence: [], 
        summary: '', 
        notAnalyzedReason: 'Analysis metadata not available yet. Please wait for AI processing to complete.',
        dataSource: 'manual_entry' as const
      };
    }
    
    // Get the actual field value for display in modal
    let fieldValue: any;
    switch(fieldName) {
      case 'website': fieldValue = form.getValues('website'); break;
      case 'socialPages': fieldValue = socialPages; break;
      case 'industryType': fieldValue = form.getValues('industryType'); break;
      case 'businessDescription': fieldValue = form.getValues('businessDescription'); break;
      case 'primaryClientTypes': fieldValue = primaryClientTypes; break;
      case 'coreCompanyValues': fieldValue = coreCompanyValues; break;
      case 'businessRunningLength': fieldValue = form.getValues('businessRunningLength'); break;
      case 'currentSoftwareTools': fieldValue = currentSoftwareTools; break;
      default: fieldValue = form.watch()[fieldName as keyof BusinessCore];
    }
    
    // Check for field-specific evidence from EnhancedBusinessAnalysisService
    const evidenceKey = `${fieldName}Evidence`;
    const confidenceKey = `${fieldName}Confidence`;
    const reasonKey = `${fieldName}NotAnalyzedReason`;
    
    // Handle specific evidence from enhanced services
    if (aiAnalysisMetadata[evidenceKey] && aiAnalysisMetadata[evidenceKey].length > 0) {
      // Format evidence to include structured data if available
      const formattedEvidence = aiAnalysisMetadata[evidenceKey].map((item: any) => {
        if (typeof item === 'object' && item.quote) {
          return {
            quote: item.quote,
            speaker: item.speaker || 'Participant',
            timestamp: item.timestamp,
            reasoning: item.reasoning || item.reason,
            confidence: item.confidence
          };
        }
        return item; // Return as-is if it's a simple string
      });
      
      return {
        confidence: (aiAnalysisMetadata[confidenceKey] || 0.75) * 100,
        evidence: formattedEvidence,
        summary: `AI extracted this information from the meeting transcript with ${Math.round((aiAnalysisMetadata[confidenceKey] || 0.75) * 100)}% confidence`,
        fieldValue,
        aiProvider: aiAnalysisMetadata.aiProvider || 'claude',
        aiModel: aiAnalysisMetadata.aiModel || 'claude-3-5-sonnet-20241022',
        analysisTimestamp: aiAnalysisMetadata.analysisTimestamp,
        dataSource: 'ai_transcript' as const  // Mark as analyzed from transcript
      };
    }
    
    // Look for general field-specific analysis (e.g., websiteAnalysis for website field)
    const analysisKey = `${fieldName}Analysis`;
    const fieldData = aiAnalysisMetadata[analysisKey];
    
    if (fieldData && (fieldData.details?.sourceQuotes || fieldData.sourceQuotes || fieldData.evidenceQuotes || fieldData.confidence)) {
      // CRITICAL FIX: Extract quotes from details object first (Step 2 API structure)
      const quotes = fieldData.details?.sourceQuotes || 
                     fieldData.sourceQuotes || 
                     fieldData.details?.evidenceQuotes || 
                     fieldData.evidenceQuotes || 
                     fieldData.evidence || 
                     [];
      
      const formattedEvidence = quotes.map((item: any) => {
        if (typeof item === 'object' && (item.quote || item.text)) {
          return {
            quote: item.quote || item.text,
            speaker: item.speaker || 'Participant',
            timestamp: item.timestamp,
            reasoning: item.reasoning || item.reason || item.analysis,
            confidence: item.confidence
          };
        }
        return item;
      });
      
      // Return data with direct props AND details object for AIFieldIndicator
      const normalizedConfidence = fieldData.confidence ? (fieldData.confidence > 1 ? fieldData.confidence : fieldData.confidence * 100) : 75;
      
      // Extract all details from the nested structure
      const extractedDetails = fieldData.details || {};
      
      return {
        confidence: normalizedConfidence,
        evidence: formattedEvidence,
        summary: fieldData.summary || fieldData.analysis || extractedDetails.summary || `AI analyzed this field from the meeting discussion`,
        fieldValue,
        dataSource: (fieldData.dataSource as any) || 'ai_analysis',
        // Direct props for legacy support
        analysisPrompt: extractedDetails.analysisPrompt || fieldData.analysisPrompt || 'Analyze the following meeting transcript to extract specific business information.',
        aiModel: extractedDetails.aiModel || fieldData.aiModel || aiAnalysisMetadata.aiModel || 'claude-3-5-sonnet-20241022',
        aiProvider: extractedDetails.aiProvider || fieldData.aiProvider || aiAnalysisMetadata.aiProvider || 'claude',
        analysisTimestamp: extractedDetails.analysisTimestamp || fieldData.analysisTimestamp || aiAnalysisMetadata.analysisTimestamp,
        // Rich details object for enhanced display - REQUIRED for accordions to show
        details: {
          sourceQuotes: formattedEvidence,
          analysisPrompt: extractedDetails.analysisPrompt || fieldData.analysisPrompt || 'Analyze the following meeting transcript to extract specific business information.',
          aiModel: extractedDetails.aiModel || fieldData.aiModel || aiAnalysisMetadata.aiModel || 'claude-3-5-sonnet-20241022',
          aiProvider: extractedDetails.aiProvider || fieldData.aiProvider || aiAnalysisMetadata.aiProvider || 'claude',
          analysisTimestamp: extractedDetails.analysisTimestamp || fieldData.analysisTimestamp || aiAnalysisMetadata.analysisTimestamp,
          logicSummary: extractedDetails.logicSummary || fieldData.logicSummary || fieldData.reasoning || fieldData.summary || `The AI analyzed this field from the meeting transcript and extracted relevant information with ${Math.round(normalizedConfidence)}% confidence.`,
          transcript: extractedDetails.transcript || fieldData.transcript,
          confidence: normalizedConfidence
        }
      };
    }
    
    // Check if there's a reason why field wasn't analyzed
    if (aiAnalysisMetadata[reasonKey]) {
      return {
        confidence: 0,
        evidence: [],
        summary: '',
        fieldValue,
        notAnalyzedReason: aiAnalysisMetadata[reasonKey],
        dataSource: 'manual_entry' as const  // No AI analysis, mark as manual
      };
    }
    
    // Check if field has values that might be AI-generated
    const hasValue = Array.isArray(fieldValue) ? fieldValue.length > 0 : !!fieldValue;
    
    if (hasValue) {
      // For arrays with multiple items or substantial text, show medium confidence
      if (Array.isArray(fieldValue) && fieldValue.length >= 2) {
        return {
          confidence: 65,
          evidence: [],
          summary: `Values present but specific transcript evidence not available. This may have been extracted from general discussion or pre-filled from other sources.`,
          fieldValue,
          notAnalyzedReason: 'Specific evidence quotes not captured during extraction, but values were identified in the conversation.',
          dataSource: 'ai_transcript' as const  // AI analyzed but evidence not captured
        };
      }
      if (typeof fieldValue === 'string' && fieldValue.length > 30) {
        return {
          confidence: 60,
          evidence: [],
          summary: `Content present but specific evidence not tracked. May be from general discussion or other sources.`,
          fieldValue,
          notAnalyzedReason: 'Value exists but detailed evidence tracking was not captured for this field.',
          dataSource: 'ai_transcript' as const  // AI analyzed but evidence not captured
        };
      }
    }
    
    // Return with no confidence for fields without AI analysis
    // Check if comprehensive analysis was run
    const hasComprehensiveAnalysis = aiAnalysisMetadata.comprehensiveAnalysisCompleted || 
                                      aiAnalysisMetadata.autoAnalyzed ||
                                      aiAnalysisMetadata.analysisSource === 'comprehensive_init';
    
    return {
      confidence: 0,
      evidence: [],
      summary: '',
      fieldValue,
      notAnalyzedReason: hasComprehensiveAnalysis 
        ? `This field was not discussed in the meeting transcript or the AI couldn't extract relevant information. You can manually add this information if needed.`
        : 'This field has not been analyzed yet. AI analysis will run automatically.',
      dataSource: hasComprehensiveAnalysis ? 'ai_transcript' as const : 'manual_entry' as const
    };
  };

  // Fetch GHL contact data for auto-population
  const { data: contactData, error: contactError } = useQuery<ContactPrefillResponse>({
    queryKey: ['/api/contact-prefill/meeting', meetingId],
    enabled: !!meetingId,
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: 2,
  });
  
  // Log error if contact data fetch fails
  useEffect(() => {
    if (contactError) {
      log.warn('Failed to fetch GHL contact data', { error: String(contactError), meetingId });
    }
  }, [contactError, meetingId]);

  const form = useForm<BusinessCore>({
    resolver: zodResolver(businessCoreSchema),
    defaultValues: {
      website: initialData?.website || '',
      socialPages: initialData?.socialPages || [],
      industryType: initialData?.industryType || [],
      businessDescription: initialData?.businessDescription || '',
      primaryClientTypes: initialData?.primaryClientTypes || [],
      coreCompanyValues: initialData?.coreCompanyValues || [],
      businessRunningLength: initialData?.businessRunningLength || '',
      currentSoftwareTools: initialData?.currentSoftwareTools || [],
    },
  });
  
  // Removed duplicate useEffect - using form.reset() method below instead
  
  // Log initial mount
  useEffect(() => {
    console.log('🌐 [StepBusinessCore] Component mounted with:', {
      initialData,
      shareToken,
      meetingId
    });
  }, []);
  

  // Sync primaryClientTypes when initialData changes
  useEffect(() => {
    if (initialData?.primaryClientTypes && 
        JSON.stringify(initialData.primaryClientTypes) !== JSON.stringify(primaryClientTypes)) {
      console.log('🔄 [StepBusinessCore] Updating primaryClientTypes from initialData:', initialData.primaryClientTypes);
      setPrimaryClientTypes(initialData.primaryClientTypes);
      form.setValue('primaryClientTypes', initialData.primaryClientTypes, { shouldValidate: false, shouldDirty: false });
    }
  }, [initialData?.primaryClientTypes]);

  // Sync coreCompanyValues when initialData changes
  useEffect(() => {
    if (initialData?.coreCompanyValues && 
        JSON.stringify(initialData.coreCompanyValues) !== JSON.stringify(coreCompanyValues)) {
      console.log('🔄 [StepBusinessCore] Updating coreCompanyValues from initialData:', initialData.coreCompanyValues);
      setCoreCompanyValues(initialData.coreCompanyValues);
      form.setValue('coreCompanyValues', initialData.coreCompanyValues, { shouldValidate: false, shouldDirty: false });
    }
  }, [initialData?.coreCompanyValues]);

  // Sync currentSoftwareTools when initialData changes
  useEffect(() => {
    if (initialData?.currentSoftwareTools && 
        JSON.stringify(initialData.currentSoftwareTools) !== JSON.stringify(currentSoftwareTools)) {
      console.log('🔄 [StepBusinessCore] Updating currentSoftwareTools from initialData:', initialData.currentSoftwareTools);
      setCurrentSoftwareTools(initialData.currentSoftwareTools);
      form.setValue('currentSoftwareTools', initialData.currentSoftwareTools, { shouldValidate: false, shouldDirty: false });
    }
  }, [initialData?.currentSoftwareTools]);

  // Sync socialPages when initialData changes
  useEffect(() => {
    if (initialData?.socialPages && 
        JSON.stringify(initialData.socialPages) !== JSON.stringify(socialPages)) {
      console.log('🔄 [StepBusinessCore] Updating socialPages from initialData:', initialData.socialPages);
      setSocialPages(initialData.socialPages);
      form.setValue('socialPages', initialData.socialPages, { shouldValidate: false, shouldDirty: false });
    }
  }, [initialData?.socialPages]);

  // Sync other form fields when initialData changes
  useEffect(() => {
    if (!initialData) return;
    
    // Update non-array fields
    if (initialData.website && form.getValues('website') !== initialData.website) {
      form.setValue('website', initialData.website, { shouldValidate: false, shouldDirty: false });
    }
    if (initialData.businessDescription && form.getValues('businessDescription') !== initialData.businessDescription) {
      form.setValue('businessDescription', initialData.businessDescription, { shouldValidate: false, shouldDirty: false });
    }
    if (initialData.businessRunningLength && form.getValues('businessRunningLength') !== initialData.businessRunningLength) {
      form.setValue('businessRunningLength', initialData.businessRunningLength, { shouldValidate: false, shouldDirty: false });
    }
    if (initialData.industryType && JSON.stringify(form.getValues('industryType')) !== JSON.stringify(initialData.industryType)) {
      form.setValue('industryType', initialData.industryType, { shouldValidate: false, shouldDirty: false });
    }
    
    // Check if we have significant new data
    const hasSignificantNewData = 
      (initialData.primaryClientTypes?.length ?? 0) > 0 ||
      (initialData.coreCompanyValues?.length ?? 0) > 0 ||
      (initialData.currentSoftwareTools?.length ?? 0) > 0 ||
      initialData.website ||
      initialData.businessDescription ||
      (initialData.industryType?.length ?? 0) > 0;
    
    // If we have significant new data, update the form key to force a complete re-render
    if (hasSignificantNewData) {
      const currentKey = formKey;
      const shouldUpdateKey = !currentKey.includes('form-') || currentKey === 'form-initial';
      if (shouldUpdateKey) {
        const newKey = `form-${Date.now()}`;
        console.log('🔄 [StepBusinessCore] Updating form key to force re-render:', newKey);
        setFormKey(newKey);
      }
    }
    
    // Mark that auto-trigger has happened if we have data
    if (!hasAutoTriggered && (
      (initialData.primaryClientTypes?.length ?? 0) > 0 || 
      (initialData.coreCompanyValues?.length ?? 0) > 0 || 
      (initialData.currentSoftwareTools?.length ?? 0) > 0
    )) {
      setHasAutoTriggered(true);
    }
  }, [initialData]);

  // Removed polling - data now syncs via initialData prop from parent component
  // The parent component (SharedAnalysisWorkflow) handles refreshing data when analysis completes

  // Fetch step data immediately on mount with zero delay
  useEffect(() => {
    const fetchStepData = async () => {
      try {
        // Immediate fetch without any delay - fetch data as soon as component mounts
        const response = await apiRequest(`/api/shared-workflow/${shareToken}/step/2/data`, {
          method: 'GET'
        });
        
        log.debug('Step 2 data response received', response);
        console.log('🔍 [StepBusinessCore] Full step data response:', response);
        
        // Store AI analysis metadata for tooltip display
        if (response.metadata) {
          console.log('🎉 [StepBusinessCore] Setting AI metadata from step data:', response.metadata);
          setAiAnalysisMetadata(response.metadata);
          log.debug('Set AI analysis metadata', response.metadata);
        } else {
          console.log('❌ [StepBusinessCore] No metadata in step data response');
        }
        
        if (response.stepData) {
          const stepData = response.stepData;
          
          // Log what data we have
          log.info('Step 2 data loaded', {
            hasWebsite: !!stepData.website,
            hasIndustryType: !!stepData.industryType,
            industryTypeValue: stepData.industryType,
            hasBusinessDescription: !!stepData.businessDescription,
            businessDescriptionPreview: stepData.businessDescription ? stepData.businessDescription.substring(0, 100) : null,
            allFields: Object.keys(stepData)
          });
          
          // Set business information explicitly
          if (stepData.website) {
            form.setValue('website', stepData.website);
            log.debug('Set website from step data', { website: stepData.website });
          }
          if (stepData.industryType) {
            const rawIndustries = Array.isArray(stepData.industryType) ? stepData.industryType : [stepData.industryType];
            
            // Map to valid industry types
            const validIndustryTypes = ['Building - Residential', 'Building - Commercial', 'Plumbing', 'Roofer', 'Solar', 'Electrical', 'Plastering', 'Painting', 'Tiling', 'Concreting', 'Allied Health', 'NDIS', 'HVAC', 'Other'];
            const mappedIndustries: string[] = [];
            
            rawIndustries.forEach((industry: string) => {
              const industryLower = industry.toLowerCase();
              
              if (validIndustryTypes.includes(industry)) {
                mappedIndustries.push(industry);
              } else {
                // Map based on keywords
                if (industryLower.includes('plumb')) mappedIndustries.push('Plumbing');
                if (industryLower.includes('electric')) mappedIndustries.push('Electrical');
                if (industryLower.includes('build') || industryLower.includes('construction')) {
                  mappedIndustries.push(industryLower.includes('commercial') ? 'Building - Commercial' : 'Building - Residential');
                }
                if (industryLower.includes('roof')) mappedIndustries.push('Roofer');
                if (industryLower.includes('solar')) mappedIndustries.push('Solar');
                if (industryLower.includes('hvac') || industryLower.includes('air condition')) mappedIndustries.push('HVAC');
                if (industryLower.includes('paint')) mappedIndustries.push('Painting');
                if (industryLower.includes('plaster')) mappedIndustries.push('Plastering');
                if (industryLower.includes('tile') || industryLower.includes('tiling')) mappedIndustries.push('Tiling');
                if (industryLower.includes('concrete')) mappedIndustries.push('Concreting');
                if (industryLower.includes('ndis')) mappedIndustries.push('NDIS');
                if (industryLower.includes('allied health') || industryLower.includes('physiotherapy')) mappedIndustries.push('Allied Health');
                
                if (mappedIndustries.length === 0) mappedIndustries.push('Other');
              }
            });
            
            const uniqueIndustries = Array.from(new Set(mappedIndustries));
            form.setValue('industryType', uniqueIndustries, { shouldValidate: true, shouldDirty: true, shouldTouch: true });
            log.debug('Set industryType from step data', { original: rawIndustries, mapped: uniqueIndustries });
          } else {
            // No industryType in step data - try to detect from business description
            log.debug('No industryType in step data, attempting to detect from business description');
            if (stepData.businessDescription) {
              const descLower = stepData.businessDescription.toLowerCase();
              const detectedIndustries: string[] = [];
              
              // Detect industries from business description
              if (descLower.includes('architect')) detectedIndustries.push('Building - Residential');
              if (descLower.includes('construction') || descLower.includes('build')) {
                if (!detectedIndustries.includes('Building - Residential')) {
                  detectedIndustries.push('Building - Residential');
                }
                if (descLower.includes('commercial')) {
                  detectedIndustries.push('Building - Commercial');
                }
              }
              if (descLower.includes('plumb')) detectedIndustries.push('Plumbing');
              if (descLower.includes('electric')) detectedIndustries.push('Electrical');
              if (descLower.includes('roof')) detectedIndustries.push('Roofer');
              if (descLower.includes('solar')) detectedIndustries.push('Solar');
              if (descLower.includes('hvac') || descLower.includes('air condition')) detectedIndustries.push('HVAC');
              if (descLower.includes('paint')) detectedIndustries.push('Painting');
              if (descLower.includes('plaster')) detectedIndustries.push('Plastering');
              if (descLower.includes('tile') || descLower.includes('tiling')) detectedIndustries.push('Tiling');
              if (descLower.includes('concrete')) detectedIndustries.push('Concreting');
              
              if (detectedIndustries.length > 0) {
                form.setValue('industryType', detectedIndustries, { shouldValidate: true, shouldDirty: true, shouldTouch: true });
                log.info('Auto-detected industryType from business description', { 
                  description: stepData.businessDescription.substring(0, 100),
                  detected: detectedIndustries 
                });
              } else {
                log.warn('No industries detected from business description', {
                  description: stepData.businessDescription.substring(0, 100)
                });
              }
            }
          }
          if (stepData.businessDescription) {
            form.setValue('businessDescription', stepData.businessDescription);
            log.debug('Set businessDescription from step data', { businessDescription: stepData.businessDescription });
          }
          if (stepData.businessRunningLength) {
            form.setValue('businessRunningLength', stepData.businessRunningLength);
            log.debug('Set businessRunningLength from step data', { businessRunningLength: stepData.businessRunningLength });
          }
          
          // Set array fields - ensure both state and form are updated
          if (stepData.socialPages && Array.isArray(stepData.socialPages)) {
            setSocialPages(stepData.socialPages);
            form.setValue('socialPages', stepData.socialPages, { shouldValidate: true, shouldDirty: false });
            log.info('Set socialPages from step data', { socialPages: stepData.socialPages });
          }
          if (stepData.primaryClientTypes && Array.isArray(stepData.primaryClientTypes)) {
            const clientTypes = stepData.primaryClientTypes;
            setPrimaryClientTypes(clientTypes);
            form.setValue('primaryClientTypes', clientTypes, { shouldValidate: true, shouldDirty: false });
            console.log('✅ [StepBusinessCore] Set primaryClientTypes:', clientTypes);
            log.info('Set primaryClientTypes from step data', { primaryClientTypes: clientTypes });
          }
          if (stepData.coreCompanyValues && Array.isArray(stepData.coreCompanyValues)) {
            const values = stepData.coreCompanyValues;
            setCoreCompanyValues(values);
            form.setValue('coreCompanyValues', values, { shouldValidate: true, shouldDirty: false });
            console.log('✅ [StepBusinessCore] Set coreCompanyValues:', values);
            log.info('Set coreCompanyValues from step data', { coreCompanyValues: values });
          }
          if (stepData.currentSoftwareTools && Array.isArray(stepData.currentSoftwareTools)) {
            const tools = stepData.currentSoftwareTools;
            setCurrentSoftwareTools(tools);
            form.setValue('currentSoftwareTools', tools, { shouldValidate: true, shouldDirty: false });
            console.log('✅ [StepBusinessCore] Set currentSoftwareTools:', tools);
            log.info('Set currentSoftwareTools from step data', { currentSoftwareTools: tools });
          }
        }
        
        // Track field analysis for Sentry
        trackStepLoad(2, shareToken, response.stepData || {}, response.metadata, {
          meetingId: response.meetingId || meetingId,
          ghlContactId: response.ghlContactId || (contactData as any)?.data?.ghlContactId,
          hasTranscript: response.hasTranscript || false,
          ghlData: (contactData as any)?.data,
          shareCreatedAt: response.shareCreatedAt
        });
      } catch (error) {
        console.log('No existing step 2 data found:', error);
        
        // Track even when no data is found to catch missing fields
        trackStepLoad(2, shareToken, {}, {}, {
          meetingId,
          hasTranscript: false
        });
      }
    };

    // Call immediately without any delay
    fetchStepData();
  }, [shareToken, form, meetingId, contactData]);
  
  // Re-fetch step data after AI analysis completes
  useEffect(() => {
    // When isLoading changes from true to false, it means AI analysis just completed
    if (!isLoading && aiSuggestionsApplied) {
      const refetchAfterAnalysis = async () => {
        try {
          log.info('Re-fetching step data after AI analysis completion');
          
          // Minimal delay to ensure backend has processed the analysis results
          await new Promise(resolve => setTimeout(resolve, 200));
          
          // Force invalidate any cached data for this step
          queryClient.invalidateQueries({ 
            queryKey: [`/api/shared-workflow/${shareToken}/step/2/data`] 
          });
          
          // Fetch fresh data
          const cacheBuster = Date.now();
          const response = await apiRequest(`/api/shared-workflow/${shareToken}/step/2/data?t=${cacheBuster}`, {
            method: 'GET'
          });
          
          log.debug('Step 2 data response after AI analysis', response);
          
          if (response.stepData) {
            const stepData = response.stepData;
            
            // Set industry type if present using centralized mapping
            if (stepData.industryType) {
              const mappedIndustries = mapToValidIndustryType(stepData.industryType);
              form.setValue('industryType', mappedIndustries, { shouldValidate: true, shouldDirty: true, shouldTouch: true });
              log.info('Set industryType after AI analysis', { original: stepData.industryType, mapped: mappedIndustries });
            }
            
            // Set other fields
            if (stepData.website) {
              form.setValue('website', stepData.website);
            }
            if (stepData.businessDescription) {
              form.setValue('businessDescription', stepData.businessDescription);
            }
            if (stepData.businessRunningLength) {
              form.setValue('businessRunningLength', stepData.businessRunningLength);
            }
            
            // Set array fields
            if (stepData.socialPages) {
              setSocialPages(stepData.socialPages);
              log.debug('Set socialPages after AI analysis', { socialPages: stepData.socialPages });
            }
            if (stepData.primaryClientTypes) {
              setPrimaryClientTypes(stepData.primaryClientTypes);
              form.setValue('primaryClientTypes', stepData.primaryClientTypes);
            }
            if (stepData.coreCompanyValues) {
              setCoreCompanyValues(stepData.coreCompanyValues);
              form.setValue('coreCompanyValues', stepData.coreCompanyValues);
            }
            if (stepData.currentSoftwareTools) {
              setCurrentSoftwareTools(stepData.currentSoftwareTools);
              form.setValue('currentSoftwareTools', stepData.currentSoftwareTools);
            }
            
            // Store metadata
            if (response.metadata) {
              console.log('🎉 [StepBusinessCore] Setting AI metadata after analysis:', response.metadata);
              setAiAnalysisMetadata(response.metadata);
            } else {
              console.log('❌ [StepBusinessCore] No metadata returned from AI analysis');
            }
          }
        } catch (error) {
          log.warn('Failed to re-fetch step data after AI analysis', { error: String(error) });
        }
      };
      
      refetchAfterAnalysis();
    }
  }, [isLoading, aiSuggestionsApplied, shareToken, form, queryClient]);

  // Also handle initialData when it becomes available
  useEffect(() => {
    if (initialData && Object.keys(initialData).length > 0) {
      log.debug('Applying Step 2 initialData', initialData);
      
      // Set business information from initialData
      if (initialData.website) {
        form.setValue('website', initialData.website);
        log.debug('Set website from initialData', { website: initialData.website });
      }
      if (initialData.industryType) {
        const rawIndustries = Array.isArray(initialData.industryType) ? initialData.industryType : [initialData.industryType];
        
        // Map to valid industry types
        const validIndustryTypes = ['Building - Residential', 'Building - Commercial', 'Plumbing', 'Roofer', 'Solar', 'Electrical', 'Plastering', 'Painting', 'Tiling', 'Concreting', 'Allied Health', 'NDIS', 'HVAC', 'Other'];
        const mappedIndustries: string[] = [];
        
        rawIndustries.forEach((industry: string) => {
          const industryLower = industry.toLowerCase();
          
          // Check if it's already a valid type
          if (validIndustryTypes.includes(industry)) {
            mappedIndustries.push(industry);
          } else {
            // Map based on keywords
            if (industryLower.includes('plumb')) mappedIndustries.push('Plumbing');
            if (industryLower.includes('electric')) mappedIndustries.push('Electrical');
            if (industryLower.includes('build') || industryLower.includes('construction')) {
              mappedIndustries.push(industryLower.includes('commercial') ? 'Building - Commercial' : 'Building - Residential');
            }
            if (industryLower.includes('roof')) mappedIndustries.push('Roofer');
            if (industryLower.includes('solar')) mappedIndustries.push('Solar');
            if (industryLower.includes('hvac') || industryLower.includes('air condition')) mappedIndustries.push('HVAC');
            if (industryLower.includes('paint')) mappedIndustries.push('Painting');
            if (industryLower.includes('plaster')) mappedIndustries.push('Plastering');
            if (industryLower.includes('tile') || industryLower.includes('tiling')) mappedIndustries.push('Tiling');
            if (industryLower.includes('concrete')) mappedIndustries.push('Concreting');
            if (industryLower.includes('ndis')) mappedIndustries.push('NDIS');
            if (industryLower.includes('allied health') || industryLower.includes('physiotherapy')) mappedIndustries.push('Allied Health');
            
            // Default to "Other" if no matches
            if (mappedIndustries.length === 0) mappedIndustries.push('Other');
          }
        });
        
        const uniqueIndustries = Array.from(new Set(mappedIndustries));
        form.setValue('industryType', uniqueIndustries, { shouldValidate: true, shouldDirty: true, shouldTouch: true });
        log.debug('Set industryType from initialData', { original: rawIndustries, mapped: uniqueIndustries });
      } else if (!form.getValues('industryType') || form.getValues('industryType')?.length === 0) {
        // No industryType in initialData - try to detect from business description
        if (initialData.businessDescription) {
          const descLower = initialData.businessDescription.toLowerCase();
          const detectedIndustries: string[] = [];
          
          // Detect industries from business description
          if (descLower.includes('architect')) detectedIndustries.push('Building - Residential');
          if (descLower.includes('construction') || descLower.includes('build')) {
            if (!detectedIndustries.includes('Building - Residential')) {
              detectedIndustries.push('Building - Residential');
            }
            if (descLower.includes('commercial')) {
              detectedIndustries.push('Building - Commercial');
            }
          }
          if (descLower.includes('plumb')) detectedIndustries.push('Plumbing');
          if (descLower.includes('electric')) detectedIndustries.push('Electrical');
          if (descLower.includes('roof')) detectedIndustries.push('Roofer');
          if (descLower.includes('solar')) detectedIndustries.push('Solar');
          if (descLower.includes('hvac') || descLower.includes('air condition')) detectedIndustries.push('HVAC');
          if (descLower.includes('paint')) detectedIndustries.push('Painting');
          if (descLower.includes('plaster')) detectedIndustries.push('Plastering');
          if (descLower.includes('tile') || descLower.includes('tiling')) detectedIndustries.push('Tiling');
          if (descLower.includes('concrete')) detectedIndustries.push('Concreting');
          
          if (detectedIndustries.length > 0) {
            form.setValue('industryType', detectedIndustries, { shouldValidate: true, shouldDirty: true, shouldTouch: true });
            log.info('Auto-detected industryType from initialData business description', { 
              description: initialData.businessDescription.substring(0, 100),
              detected: detectedIndustries 
            });
          } else {
            log.warn('No industries detected from initialData business description', {
              description: initialData.businessDescription.substring(0, 100)
            });
          }
        }
      }
      if (initialData.businessDescription) {
        form.setValue('businessDescription', initialData.businessDescription);
        log.debug('Set businessDescription from initialData', { businessDescription: initialData.businessDescription });
      }
      if (initialData.businessRunningLength) {
        form.setValue('businessRunningLength', initialData.businessRunningLength);
        log.debug('Set businessRunningLength from initialData', { businessRunningLength: initialData.businessRunningLength });
      }
      
      // Set array fields from initialData
      if (initialData.primaryClientTypes) {
        setPrimaryClientTypes(initialData.primaryClientTypes);
        form.setValue('primaryClientTypes', initialData.primaryClientTypes);
      }
      if (initialData.coreCompanyValues) {
        setCoreCompanyValues(initialData.coreCompanyValues);
        form.setValue('coreCompanyValues', initialData.coreCompanyValues);
      }
      if (initialData.currentSoftwareTools) {
        setCurrentSoftwareTools(initialData.currentSoftwareTools);
        form.setValue('currentSoftwareTools', initialData.currentSoftwareTools);
      }
    }
  }, [initialData, form]);

  // Stable data change callback to prevent infinite re-renders
  const handleDataChange = useCallback((data: Partial<BusinessCore>) => {
    try {
      if (onDataChange && typeof onDataChange === 'function') {
        onDataChange(data);
      }
    } catch (error) {
      log.warn('Data change callback error', { error: String(error) });
    }
  }, [onDataChange]);

  // Watch for form changes and auto-save with debouncing
  const watchedData = form.watch();
  const [lastFormData, setLastFormData] = useState<string>('');
  
  useEffect(() => {
    try {
      const formData = {
        ...watchedData,
        socialPages: socialPages || [],
        primaryClientTypes: primaryClientTypes || [],
        coreCompanyValues: coreCompanyValues || [],
        currentSoftwareTools: currentSoftwareTools || []
      };
      
      // Only update if data actually changed (prevent infinite loops)
      const formDataString = JSON.stringify(formData);
      if (formDataString !== lastFormData) {
        setLastFormData(formDataString);
        
        const validData = businessCoreSchema.partial().safeParse(formData);
        if (validData.success) {
          // Debounce the update to prevent rapid fire updates
          handleDataChange(validData.data);
        }
      }
    } catch (error) {
      log.warn('Form data change error', { error: String(error) });
    }
  }, [watchedData, socialPages, primaryClientTypes, coreCompanyValues, currentSoftwareTools, handleDataChange, lastFormData]);

  // Apply AI suggestions when available
  useEffect(() => {
    try {
      if (aiSuggestions && typeof aiSuggestions === 'object') {
        let appliedCount = 0;
        const expectedFields = ['website', 'industryType', 'socialPages', 'primaryClientTypes', 'coreCompanyValues', 'currentSoftwareTools'];
        
        Object.entries(aiSuggestions).forEach(([key, value]) => {
          if (value !== null && value !== undefined) {
            if (key === 'industryType') {
              // Use centralized mapping for industry type
              const mappedIndustries = mapToValidIndustryType(value);
              
              form.setValue('industryType', mappedIndustries, { shouldValidate: true, shouldDirty: true, shouldTouch: true });
              appliedCount++;
              log.debug('Set industryType from AI suggestions', { 
                original: value, 
                mapped: mappedIndustries 
              });
            } else if (key === 'socialPages' && Array.isArray(value)) {
              setSocialPages(value);
              appliedCount++;
            } else if (key === 'primaryClientTypes' && Array.isArray(value)) {
              setPrimaryClientTypes(value);
              appliedCount++;
            } else if (key === 'coreCompanyValues' && Array.isArray(value)) {
              setCoreCompanyValues(value);
              appliedCount++;
            } else if (key === 'currentSoftwareTools' && Array.isArray(value)) {
              setCurrentSoftwareTools(value);
              appliedCount++;
            } else if (typeof value === 'string' && value.trim() !== '') {
              try {
                const currentValue = form.getValues(key as keyof BusinessCore);
                if (!currentValue) {
                  form.setValue(key as keyof BusinessCore, value as any);
                  if (expectedFields.includes(key)) {
                    appliedCount++;
                  }
                }
              } catch (formError) {
                log.warn(`Form setValue error for key ${key}`, { error: String(formError) });
              }
            }
          }
        });
        
        // Mark suggestions as applied after processing
        if (appliedCount > 0) {
          setAiSuggestionsApplied(true);
          log.info('AI suggestions applied', { appliedCount, totalSuggestions: Object.keys(aiSuggestions).length });
        }
      }
    } catch (error) {
      log.warn('AI suggestions application error', { error: String(error) });
    }
  }, [aiSuggestions, form]);

  // Auto-populate fields from GHL contact data and AI analysis
  useEffect(() => {
    try {
      if (contactData) {
        log.debug('GHL contact data received', { 
          hasData: !!(contactData as any)?.data,
          success: (contactData as any)?.success,
          fields: (contactData as any)?.data ? Object.keys((contactData as any).data) : []
        });
        
        if ((contactData as any).success && (contactData as any).data) {
          const data = (contactData as any).data;
          
          // Auto-populate website field
          if (data.website && typeof data.website === 'string' && !form.getValues('website')) {
            form.setValue('website', data.website);
            log.info('Auto-populated website from GHL', { website: data.website });
          }
          
          // Auto-populate company name as part of business description if available
          if (data.companyName && typeof data.companyName === 'string' && !form.getValues('businessDescription')) {
            const description = `${data.companyName} - ${data.businessDescription || 'Business services'}`;
            form.setValue('businessDescription', description);
            log.info('Auto-populated business description from GHL', { description });
          } else if (data.businessDescription && typeof data.businessDescription === 'string' && !form.getValues('businessDescription')) {
            form.setValue('businessDescription', data.businessDescription);
            log.info('Auto-populated business description from GHL', { businessDescription: data.businessDescription });
          }
          
          // Auto-populate industry type
          if (data.industryType && typeof data.industryType === 'string' && !form.getValues('industryType')) {
            form.setValue('industryType', data.industryType);
            log.info('Auto-populated industry type from GHL', { industryType: data.industryType });
          }
          
          // Auto-populate business running length
          if (data.businessRunningLength && typeof data.businessRunningLength === 'string' && !form.getValues('businessRunningLength')) {
            form.setValue('businessRunningLength', data.businessRunningLength);
            log.info('Auto-populated business running length from GHL', { businessRunningLength: data.businessRunningLength });
          }
        } else {
          log.debug('No GHL contact data available for auto-population', { 
            success: (contactData as any)?.success,
            message: (contactData as any)?.message 
          });
        }
      }
    } catch (error) {
      log.warn('Contact data population error:', { error: String(error) });
    }
  }, [contactData, form]);

  // Auto-trigger AI analysis when component mounts if Industry Type is empty
  useEffect(() => {
    // Check if Industry Type field is empty (required field that needs AI analysis)
    const industryTypeEmpty = !form.getValues('industryType') || form.getValues('industryType')?.length === 0;
    
    log.info('Auto-trigger check for Industry Type', {
      industryTypeValue: form.getValues('industryType'),
      isEmpty: industryTypeEmpty,
      hasAutoTriggered,
      isLoading,
      meetingId
    });
    
    // Only trigger if we have a meeting ID, industry type is empty, and not currently loading
    if (meetingId && onAiAnalyze && industryTypeEmpty && !isLoading) {
        // ENABLED - Auto-triggering Business Profile AI analysis with smart timing
        log.info('Auto-triggering Business Profile AI analysis (smart delay for rate limit protection)');
        setHasAutoTriggered(true);
        
        // Log to Sentry that auto-trigger is happening
        Sentry.captureMessage('[APP.EVA] Business Profile - Auto-trigger initiated', {
          level: 'info',
          tags: {
            component: 'StepBusinessCore',
            action: 'auto_trigger_initiated',
            preAnalyzed: aiAnalysisMetadata?.preAnalyzed ? 'true' : 'false'
          },
          extra: {
            meetingId,
            timestamp: new Date().toISOString(),
            isEmpty: true
          }
        });
        
        // Smart delay: shorter if pre-analysis already ran, longer otherwise
        const delay = aiAnalysisMetadata?.preAnalyzed ? 3000 : 6000;
        setTimeout(() => {
          try {
            log.info('Executing auto-triggered Business Profile AI analysis');
            
            // Reset state and show progress modal
            setIsAnalysisModalOpen(true);
            setAnalysisStage('initializing');
            setAnalysisProgress(0);
            setAnalysisError(null);
            setAiSuggestionsApplied(false);
            setWaitingForFieldPopulation(false);
            setWaitStartTime(null);
            
            // Log modal trigger to console
            console.log('[APP.EVA] Business Profile - Modal triggered (auto)');
            
            onAiAnalyze();
          } catch (error) {
            log.warn('Business Profile auto-trigger failed', { error: String(error) });
            setAnalysisError('Failed to start analysis. Please try again.');
            
            // Log error to Sentry
            Sentry.captureException(error, {
              tags: {
                component: 'StepBusinessCore',
                action: 'auto_trigger_failed'
              }
            });
          }
        }, delay); // Dynamic delay based on context
      } else {
        // Log to console why auto-trigger was skipped
        console.log('[APP.EVA] Business Profile - Auto-trigger skipped (Industry Type not empty)', {
          hasIndustryType: !!form.getValues('industryType'),
          industryTypeValue: form.getValues('industryType')
        });
      }
  }, [meetingId, onAiAnalyze, hasAutoTriggered, isLoading, form, aiAnalysisMetadata]);

  const addListItem = (list: string[], setList: (items: string[]) => void, item: string) => {
    try {
      if (item && typeof item === 'string' && item.trim() && Array.isArray(list) && !list.includes(item.trim())) {
        setList([...list, item.trim()]);
      }
    } catch (error) {
      log.warn('Add list item error', { error: String(error) });
    }
  };

  const removeListItem = (list: string[], setList: (items: string[]) => void, index: number) => {
    try {
      if (Array.isArray(list) && typeof index === 'number' && index >= 0 && index < list.length) {
        setList(list.filter((_, i) => i !== index));
      }
    } catch (error) {
      log.warn('Remove list item error', { error: String(error) });
    }
  };

  const handleAiAnalyze = () => {
    try {
      if (onAiAnalyze && typeof onAiAnalyze === 'function') {
        // Reset state and show progress modal
        setIsAnalysisModalOpen(true);
        setAnalysisStage('initializing');
        setAnalysisProgress(0);
        setAnalysisError(null);
        setAiSuggestionsApplied(false);
        setWaitingForFieldPopulation(false);
        setWaitStartTime(null);
        
        // Log manual trigger to console
        console.log('[APP.EVA] Business Profile - Modal triggered (manual)');
        
        onAiAnalyze();
      }
    } catch (error) {
      log.warn('AI analyze trigger error', { error: String(error) });
      setAnalysisError('Failed to start analysis. Please try again.');
      
      // Log error to Sentry
      Sentry.captureException(error, {
        tags: {
          component: 'StepBusinessCore',
          action: 'manual_trigger_failed'
        }
      });
    }
  };

  const onSubmit = (data: BusinessCore) => {
    try {
      const completeData = {
        ...data,
        socialPages: socialPages || [],
        primaryClientTypes: primaryClientTypes || [],
        coreCompanyValues: coreCompanyValues || [],
        currentSoftwareTools: currentSoftwareTools || []
      };
      
      if (onDataChange && typeof onDataChange === 'function') {
        onDataChange(completeData);
      }
      
      if (onNext && typeof onNext === 'function') {
        onNext();
      }
    } catch (error) {
      log.warn('Form submission error', { error: String(error) });
    }
  };

  const isFormValid = form.watch('industryType');
  
  // Track AI analysis completion
  useEffect(() => {
    // Only mark as complete if we were previously loading and now finished
    if (isLoading === false && isAnalysisModalOpen && analysisStage !== 'initializing') {
      // Analysis completed - but only if we were actually analyzing
      if (analysisProgress > 10) { // Ensure some progress was made
        setAnalysisStage('complete');
        setAnalysisProgress(100);
        
        // Set AI suggestions as applied since analysis completed
        setAiSuggestionsApplied(true);
        
        // Check if fields are populated and close modal
        const formValues = form.getValues();
        
        // Check if critical fields have their original values or new AI values
        const criticalFieldsPopulated = Boolean(
          formValues.industryType && formValues.industryType.length > 0 && 
          formValues.businessDescription?.trim()
        );
        
        // Check if AI-specific fields have been populated (not just critical ones)
        const aiFieldsPopulated = Boolean(
          (primaryClientTypes && primaryClientTypes.length > 0) ||
          (coreCompanyValues && coreCompanyValues.length > 0) ||
          (currentSoftwareTools && currentSoftwareTools.length > 0) ||
          formValues.website?.trim() ||
          (socialPages && socialPages.length > 0)
        );
        
        console.log('AI analysis completed - checking field population:', {
          criticalFieldsPopulated,
          aiFieldsPopulated,
          shouldClose: criticalFieldsPopulated || aiFieldsPopulated
        });
        
        // Close modal after a brief delay to show completion
        setTimeout(() => {
          setIsAnalysisModalOpen(false);
          setWaitingForFieldPopulation(false);
          setAiSuggestionsApplied(false); // Reset for next analysis
          setWaitStartTime(null);
          
          // Log successful completion to Sentry
          Sentry.captureMessage('[APP.EVA] Business Profile - Analysis completed successfully', {
            level: 'info',
            tags: {
              component: 'StepBusinessCore',
              action: 'analysis_completed',
              closing_reason: 'analysis_complete'
            },
            extra: {
              fieldsPopulated: {
                website: !!formValues.website,
                industryType: !!formValues.industryType,
                businessDescription: !!formValues.businessDescription,
                businessRunningLength: !!formValues.businessRunningLength,
                primaryClientTypes: primaryClientTypes?.length || 0,
                coreCompanyValues: coreCompanyValues?.length || 0,
                currentSoftwareTools: currentSoftwareTools?.length || 0,
                socialPages: socialPages?.length || 0
              }
            }
          });
        }, 1500); // Brief delay to show completion state
      }
    } else if (isLoading === true && isAnalysisModalOpen) {
      // Update progress stages during analysis
      const progressInterval = setInterval(() => {
        setAnalysisProgress(prev => {
          if (prev < 20) {
            setAnalysisStage('initializing');
            return prev + 2;
          } else if (prev < 60) {
            setAnalysisStage('analyzing');
            return prev + 1.5;
          } else if (prev < 80) {
            setAnalysisStage('extracting');
            return prev + 1;
          } else if (prev < 95) {
            setAnalysisStage('finalizing');
            return prev + 0.5;
          }
          return prev;
        });
      }, 200);
      
      return () => clearInterval(progressInterval);
    }
  }, [isLoading, isAnalysisModalOpen, analysisStage, analysisProgress, form, aiSuggestionsApplied, primaryClientTypes, coreCompanyValues, currentSoftwareTools, socialPages, waitingForFieldPopulation, waitStartTime]);

  return (
    <>
      {/* AI Analysis Progress Modal */}
      <AIAnalysisProgressModal
        isOpen={isAnalysisModalOpen}
        onClose={() => {
          setIsAnalysisModalOpen(false);
          setAnalysisError(null);
          setAiSuggestionsApplied(false);
          setWaitingForFieldPopulation(false);
          setWaitStartTime(null);
        }}
        analysisProgress={analysisProgress}
        analysisStage={analysisStage}
        error={analysisError}
      />
      
      <div className="max-w-3xl mx-auto space-y-6">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold text-gray-900">Business Profile</h2>
        <p className="text-gray-600">
          Tell us about your business structure, industry, and core operations.
        </p>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-lg flex items-center gap-2">
                <Building className="w-5 h-5" />
                Business Information
              </CardTitle>
              <CardDescription>Core business details and industry information</CardDescription>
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
          <Form {...form} key={formKey}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              {/* Core Business Fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="website"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex items-center justify-between mb-2">
                        <FormLabel className="flex items-center gap-2">
                          <Globe className="w-4 h-4" />
                          Website URL
                          {standardizedData && getFieldConfidence(standardizedData, 'website') !== undefined && (
                            <FieldConfidenceIndicator
                              confidence={getFieldConfidence(standardizedData, 'website')}
                              dataSource={getFieldSource(standardizedData, 'website') as any}
                              evidence={standardizedData?.website?.evidence}
                              compact={true}
                              showTooltip={true}
                            />
                          )}
                        </FormLabel>
                        <AIFieldIndicator 
                          fieldName="Website"
                          {...getAIFieldData('website')}
                          analysisType="businessCore"
                        />
                      </div>
                      <FormControl>
                        <Input 
                          placeholder="https://yourwebsite.com" 
                          {...field}
                          value={field.value || ''}
                          onBlur={(e) => {
                            field.onBlur();
                            // Trigger industry analysis if website URL is entered and industry is empty
                            const websiteValue = e.target.value;
                            const currentIndustry = form.getValues('industryType');
                            if (websiteValue && websiteValue.startsWith('http') && !currentIndustry) {
                              log.info('Website URL entered, triggering industry analysis', { website: websiteValue });
                              
                              // Log website trigger to Sentry
                              Sentry.captureMessage('[APP.EVA] Business Profile - Website analysis triggered', {
                                level: 'info',
                                tags: {
                                  component: 'StepBusinessCore',
                                  action: 'website_analysis_triggered'
                                },
                                extra: {
                                  hasWebsite: true,
                                  websiteLength: websiteValue.length
                                }
                              });
                              
                              // Trigger AI analysis after a short delay to detect industry from website
                              setTimeout(() => {
                                if (onAiAnalyze && typeof onAiAnalyze === 'function') {
                                  // Reset state and show progress modal for website analysis
                                  setIsAnalysisModalOpen(true);
                                  setAnalysisStage('extracting');
                                  setAnalysisProgress(60);
                                  setAnalysisError(null);
                                  setAiSuggestionsApplied(false);
                                  setWaitingForFieldPopulation(false);
                                  setWaitStartTime(null);
                                  
                                  Sentry.captureMessage('[APP.EVA] Business Profile - Modal triggered (website)', {
                                    level: 'info',
                                    tags: {
                                      component: 'StepBusinessCore',
                                      action: 'modal_triggered',
                                      trigger_type: 'website'
                                    }
                                  });
                                  
                                  onAiAnalyze();
                                }
                              }, 1500);
                            }
                          }}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="industryType"
                  render={({ field }) => (
                    <FormItem>
                      <div className="flex items-center justify-between mb-2">
                        <FormLabel className="flex items-center gap-2">
                          Industry Type
                          <Badge variant="destructive" className="text-xs">Required</Badge>
                          {/* Show standardized data confidence */}
                          {standardizedData && getFieldConfidence(standardizedData, 'industryType') !== undefined && (
                            <FieldConfidenceIndicator
                              confidence={getFieldConfidence(standardizedData, 'industryType')}
                              dataSource={getFieldSource(standardizedData, 'industryType') as any}
                              evidence={standardizedData?.industryType?.evidence}
                              compact={true}
                              showTooltip={true}
                            />
                          )}
                          {/* Show enhanced industry detection confidence */}
                          {submissionData?.aiConfidenceScores?.industryAnalysis && (
                            <FieldConfidenceIndicator
                              confidence={submissionData.aiConfidenceScores.industryAnalysis.confidence ? 
                                submissionData.aiConfidenceScores.industryAnalysis.confidence * 100 : undefined}
                              dataSource="ai_analysis"
                              source="Enhanced Detection"
                              evidence={submissionData.aiConfidenceScores.industryAnalysis.sourceQuotes?.map((q: any) => ({
                                text: q.quote,
                                source: q.speaker,
                                timestamp: q.timestamp
                              })) || []}
                              compact={true}
                              showTooltip={true}
                            />
                          )}
                        </FormLabel>
                        <AIFieldIndicator 
                          {...getAIFieldData('industryType')}
                          analysisType="businessCore"
                          shareToken={shareToken}
                          fieldPath="businessCore.industryType"
                          fieldName="Industry Type"
                          currentValue={Array.isArray(field.value) ? field.value.join(', ') : field.value || ''}
                          onVersionRestored={() => {
                            queryClient.invalidateQueries({ queryKey: [`/api/shared-workflow/${shareToken}/step/2/data`] });
                          }}
                        />
                      </div>
                      <FormControl>
                        <SmartIndustryMultiSelector
                          value={field.value || []}
                          onChange={(newValue) => {
                            log.info('Industry selection changed', { 
                              oldValue: field.value, 
                              newValue 
                            });
                            field.onChange(newValue);
                          }}
                          meetingId={meetingId}
                          placeholder="Select industries..."
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="businessDescription"
                render={({ field }) => (
                  <FormItem>
                    <div className="flex items-center justify-between mb-2">
                      <FormLabel className="flex items-center gap-2">
                        Business Description
                        {standardizedData && getFieldConfidence(standardizedData, 'businessDescription') !== undefined && (
                          <FieldConfidenceIndicator
                            confidence={getFieldConfidence(standardizedData, 'businessDescription')}
                            dataSource={getFieldSource(standardizedData, 'businessDescription') as any}
                            evidence={standardizedData?.businessDescription?.evidence}
                            compact={true}
                            showTooltip={true}
                          />
                        )}
                      </FormLabel>
                      <AIFieldIndicator 
                        {...getAIFieldData('businessDescription')}
                        analysisType="businessCore"
                        shareToken={shareToken}
                        fieldPath="businessCore.businessDescription"
                        fieldName="Business Description"
                        currentValue={form.watch('businessDescription') ?? ''}
                        onVersionRestored={() => {
                          queryClient.invalidateQueries({ queryKey: [`/api/shared-workflow/${shareToken}/step/2/data`] });
                        }}
                      />
                    </div>
                    <FormControl>
                      <Textarea 
                        placeholder="Briefly describe what your business does, your services, and what makes you unique..."
                        className="min-h-[100px]"
                        {...field} 
                        value={field.value || ''}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="businessRunningLength"
                render={({ field }) => (
                  <FormItem>
                    <div className="flex items-center justify-between mb-2">
                      <FormLabel>How Long Has Your Business Been Running?</FormLabel>
                      <AIFieldIndicator 
                        {...getAIFieldData('businessRunningLength')}
                        analysisType="businessCore"
                        shareToken={shareToken}
                        fieldPath="businessCore.businessRunningLength"
                        fieldName="Business Running Length"
                        currentValue={form.watch('businessRunningLength') || ''}
                        onVersionRestored={() => {
                          queryClient.invalidateQueries({ queryKey: [`/api/shared-workflow/${shareToken}/step/2/data`] });
                        }}
                      />
                    </div>
                    <FormControl>
                      <Input placeholder="e.g., 5 years, Since 2019, 18 months" {...field} value={field.value || ''} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              {/* Dynamic List Fields */}
              <div className="space-y-6 border-t pt-6">
                <h4 className="font-medium text-gray-900 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-blue-600" />
                  Business Details
                </h4>

                {/* Primary Client Types */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-medium text-gray-700">
                      Primary Client Types
                    </label>
                    <AIFieldIndicator 
                      {...getAIFieldData('primaryClientTypes')}
                      analysisType="businessCore"
                      shareToken={shareToken}
                      fieldPath="businessCore.primaryClientTypes"
                      fieldName="Primary Client Types"
                      currentValue={primaryClientTypes.join(', ') || ''}
                      onVersionRestored={() => {
                        queryClient.invalidateQueries({ queryKey: [`/api/shared-workflow/${shareToken}/step/2/data`] });
                      }}
                    />
                  </div>
                  <SmartClientTypeSelector
                    value={primaryClientTypes}
                    onChange={setPrimaryClientTypes}
                    industries={form.watch('industryType') || []}
                    meetingId={meetingId}
                    placeholder="Add primary client type..."
                    disabled={isLoading}
                  />
                </div>

                {/* Core Company Values */}
                <div className="col-span-2">
                  <div className="bg-gray-50 rounded-lg p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <label className="block text-sm font-medium text-gray-900">
                        Company Values
                      </label>
                      <div className="flex items-center gap-2">
                        {coreCompanyValues.length > 0 && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => setCoreCompanyValues([])}
                            className="text-xs text-red-600 hover:text-red-700"
                          >
                            Clear All
                          </Button>
                        )}
                        {aiAnalysisMetadata?.coreCompanyValues?.confidence && (
                          <div className="flex items-center gap-2">
                            <div className="relative w-24 h-2 bg-gray-200 rounded-full overflow-hidden">
                              <div 
                                className="absolute inset-y-0 left-0 bg-green-500 rounded-full"
                                style={{ width: `${aiAnalysisMetadata.coreCompanyValues.confidence * 100}%` }}
                              />
                            </div>
                            <span className="text-sm font-medium text-gray-700">
                              {Math.round(aiAnalysisMetadata.coreCompanyValues.confidence * 100)}%
                            </span>
                          </div>
                        )}
                        <AIFieldIndicator 
                          {...getAIFieldData('coreCompanyValues')}
                          analysisType="businessCore"
                          shareToken={shareToken}
                          fieldPath="businessCore.coreCompanyValues"
                          fieldName="Company Values"
                          currentValue={coreCompanyValues.join(', ') || ''}
                          onVersionRestored={() => {
                            queryClient.invalidateQueries({ queryKey: [`/api/shared-workflow/${shareToken}/step/2/data`] });
                          }}
                        />
                      </div>
                    </div>
                    
                    <div className="space-y-3">
                      <div className="flex gap-2">
                        <Textarea 
                          placeholder="Describe a company value in detail (e.g., 'Hands-on leadership style with direct field involvement')"
                          className="min-h-[60px]"
                          onKeyPress={(e) => {
                            if (e.key === 'Enter' && e.shiftKey === false) {
                              e.preventDefault();
                              const value = e.currentTarget.value.trim();
                              if (value) {
                                // Add item if there's content
                                addListItem(coreCompanyValues, setCoreCompanyValues, value);
                                e.currentTarget.value = '';
                              } else {
                                // Move to next field if empty
                                const form = e.currentTarget.closest('form');
                                if (form) {
                                  const inputs = Array.from(form.querySelectorAll('input, textarea, select, button[type="submit"]'));
                                  const currentIndex = inputs.indexOf(e.currentTarget);
                                  if (currentIndex < inputs.length - 1) {
                                    const nextElement = inputs[currentIndex + 1] as HTMLElement;
                                    nextElement.focus();
                                  }
                                }
                              }
                            }
                          }}
                        />
                        <Button 
                          type="button" 
                          variant="outline" 
                          size="sm"
                          className="h-[60px]"
                          onClick={(e) => {
                            const textarea = e.currentTarget.parentElement?.querySelector('textarea');
                            if (textarea) {
                              const value = textarea.value.trim();
                              if (value) {
                                addListItem(coreCompanyValues, setCoreCompanyValues, value);
                                textarea.value = '';
                              }
                            }
                          }}
                        >
                          <Plus className="w-4 h-4" />
                        </Button>
                      </div>
                      
                      {coreCompanyValues.length > 0 && (
                        <div className="bg-white rounded-md p-3 space-y-2">
                          {coreCompanyValues.map((value, index) => (
                            <div key={index} className="flex items-start gap-3 group">
                              <div className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5 flex-shrink-0" />
                              <p className="text-sm text-gray-700 flex-1">{value}</p>
                              <X 
                                className="w-4 h-4 text-gray-400 hover:text-red-500 cursor-pointer opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" 
                                onClick={() => removeListItem(coreCompanyValues, setCoreCompanyValues, index)}
                              />
                            </div>
                          ))}
                        </div>
                      )}
                      
                      <p className="text-xs text-gray-500 italic">
                        Add descriptive company values that reflect your business culture and approach
                      </p>
                    </div>
                  </div>
                </div>

                {/* Current Software Tools */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-medium text-gray-700">
                      Current Software Tools & Systems
                    </label>
                    <AIFieldIndicator 
                      {...getAIFieldData('currentSoftwareTools')}
                      analysisType="businessCore"
                      shareToken={shareToken}
                      fieldPath="businessCore.currentSoftwareTools"
                      fieldName="Current Software Tools"
                      currentValue={currentSoftwareTools.join(', ') || ''}
                      onVersionRestored={() => {
                        queryClient.invalidateQueries({ queryKey: [`/api/shared-workflow/${shareToken}/step/2/data`] });
                      }}
                    />
                  </div>
                  <SmartSoftwareToolSelector
                    value={currentSoftwareTools}
                    onChange={(tools) => {
                      setCurrentSoftwareTools(tools);
                      form.setValue('currentSoftwareTools', tools);
                    }}
                    industries={form.watch('industryType') || []}
                    meetingId={meetingId}
                    placeholder="Select or add software tools..."
                    disabled={isLoading || isAnalysisModalOpen}
                  />
                </div>

                {/* Social Pages */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-medium text-gray-700">
                      Social Media Pages (Optional)
                    </label>
                    <AIFieldIndicator 
                      {...getAIFieldData('socialPages')}
                      analysisType="businessCore"
                      shareToken={shareToken}
                      fieldPath="businessCore.socialPages"
                      fieldName="Social Media Pages"
                      currentValue={socialPages.join(', ') || ''}
                      onVersionRestored={() => {
                        queryClient.invalidateQueries({ queryKey: [`/api/shared-workflow/${shareToken}/step/2/data`] });
                      }}
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="flex gap-2">
                      <Input 
                        placeholder="Add social media URL (e.g., LinkedIn, Facebook page)"
                        onKeyPress={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            const value = e.currentTarget.value.trim();
                            if (value) {
                              // Add item if there's content
                              addListItem(socialPages, setSocialPages, value);
                              e.currentTarget.value = '';
                            } else {
                              // Move to next field if empty
                              const form = e.currentTarget.closest('form');
                              if (form) {
                                const inputs = Array.from(form.querySelectorAll('input, textarea, select, button[type="submit"]'));
                                const currentIndex = inputs.indexOf(e.currentTarget);
                                if (currentIndex < inputs.length - 1) {
                                  const nextElement = inputs[currentIndex + 1] as HTMLElement;
                                  nextElement.focus();
                                }
                              }
                            }
                          }
                        }}
                      />
                      <Button 
                        type="button" 
                        variant="outline" 
                        size="sm"
                        onClick={(e) => {
                          const input = e.currentTarget.parentElement?.querySelector('input');
                          if (input) {
                            addListItem(socialPages, setSocialPages, input.value);
                            input.value = '';
                          }
                        }}
                      >
                        <Plus className="w-4 h-4" />
                      </Button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {socialPages.map((page, index) => (
                        <Badge key={index} variant="outline" className="flex items-center gap-1">
                          {page.length > 30 ? `${page.substring(0, 30)}...` : page}
                          <X 
                            className="w-3 h-3 cursor-pointer" 
                            onClick={() => removeListItem(socialPages, setSocialPages, index)}
                          />
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              {/* Navigation */}
              <div className="flex justify-between pt-6 border-t">
                <Button variant="outline" onClick={onBack}>
                  Back to Personal Profile
                </Button>
                
                <Button 
                  type="submit" 
                  disabled={!isFormValid}
                  className="px-8"
                >
                  Continue to Operations
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
    </>
  );
}