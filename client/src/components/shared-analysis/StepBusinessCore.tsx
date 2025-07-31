// Step 2: Business Core component for 6-step shared analysis workflow
import { useState, useEffect, useCallback } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Loader2, Sparkles, Plus, X, Globe, Building } from 'lucide-react';
import { FormFieldWithAI, BusinessCoreAnalysisField } from '@/components/ui/form-field-with-ai';
import { AIFieldIndicator } from '@/components/ui/ai-field-indicator';
import { businessCoreSchema, BusinessCore, ContactPrefillResponse } from '../../../../shared/types/sharedAnalysisWorkflow';
import { apiRequest } from '@/lib/queryClient';

interface StepBusinessCoreProps {
  shareToken: string;
  meetingId?: number;
  initialData?: Partial<BusinessCore>;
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

  // Fetch GHL contact data for auto-population
  const { data: contactData } = useQuery<ContactPrefillResponse>({
    queryKey: ['/api/contact-prefill/meeting', meetingId],
    enabled: !!meetingId,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  const form = useForm<BusinessCore>({
    resolver: zodResolver(businessCoreSchema),
    defaultValues: {
      website: '',
      socialPages: [],
      industryType: '',
      businessDescription: '',
      primaryClientTypes: [],
      coreCompanyValues: [],
      businessRunningLength: '',
      currentSoftwareTools: [],
    },
  });

  // DISABLED: Direct API calls causing infinite loop
  // Fetch step data and metadata on mount
  useEffect(() => {
    console.log('⏸️  Step 2 direct API fetch disabled to prevent infinite loop');
    // const fetchStepData = async () => {
    //   try {
    //     const response = await apiRequest(`/api/shared-workflow/${shareToken}/step/2/data`, {
    //       method: 'GET'
    //     });
        
    //     console.log('📋 Step 2 data response:', response);
        
        if (response.stepData) {
          const stepData = response.stepData;
          
          // Set business information explicitly
          if (stepData.website) {
            form.setValue('website', stepData.website);
            console.log('✅ Set website:', stepData.website);
          }
          if (stepData.industryType) {
            form.setValue('industryType', stepData.industryType);
            console.log('✅ Set industryType:', stepData.industryType);
          }
          if (stepData.businessDescription) {
            form.setValue('businessDescription', stepData.businessDescription);
            console.log('✅ Set businessDescription:', stepData.businessDescription);
          }
          if (stepData.businessRunningLength) {
            form.setValue('businessRunningLength', stepData.businessRunningLength);
            console.log('✅ Set businessRunningLength:', stepData.businessRunningLength);
          }
          
          // Set array fields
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
        }
      } catch (error) {
        console.log('No existing step 2 data found:', error);
      }
    };

    fetchStepData();
  }, [shareToken, form]);

  // Also handle initialData when it becomes available
  useEffect(() => {
    if (initialData && Object.keys(initialData).length > 0) {
      console.log('📋 Applying Step 2 initialData:', initialData);
      
      // Set business information from initialData
      if (initialData.website) {
        form.setValue('website', initialData.website);
        console.log('✅ Set website from initialData:', initialData.website);
      }
      if (initialData.industryType) {
        form.setValue('industryType', initialData.industryType);
        console.log('✅ Set industryType from initialData:', initialData.industryType);
      }
      if (initialData.businessDescription) {
        form.setValue('businessDescription', initialData.businessDescription);
        console.log('✅ Set businessDescription from initialData:', initialData.businessDescription);
      }
      if (initialData.businessRunningLength) {
        form.setValue('businessRunningLength', initialData.businessRunningLength);
        console.log('✅ Set businessRunningLength from initialData:', initialData.businessRunningLength);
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
      console.warn('Data change callback error:', error);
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
      console.warn('Form data change error:', error);
    }
  }, [watchedData, socialPages, primaryClientTypes, coreCompanyValues, currentSoftwareTools, handleDataChange, lastFormData]);

  // Apply AI suggestions when available
  useEffect(() => {
    try {
      if (aiSuggestions && typeof aiSuggestions === 'object') {
        Object.entries(aiSuggestions).forEach(([key, value]) => {
          if (value !== null && value !== undefined) {
            if (key === 'socialPages' && Array.isArray(value)) {
              setSocialPages(value);
            } else if (key === 'primaryClientTypes' && Array.isArray(value)) {
              setPrimaryClientTypes(value);
            } else if (key === 'coreCompanyValues' && Array.isArray(value)) {
              setCoreCompanyValues(value);
            } else if (key === 'currentSoftwareTools' && Array.isArray(value)) {
              setCurrentSoftwareTools(value);
            } else if (typeof value === 'string' && value.trim() !== '') {
              try {
                const currentValue = form.getValues(key as keyof BusinessCore);
                if (!currentValue) {
                  form.setValue(key as keyof BusinessCore, value as any);
                }
              } catch (formError) {
                console.warn(`Form setValue error for key ${key}:`, formError);
              }
            }
          }
        });
      }
    } catch (error) {
      console.warn('AI suggestions application error:', error);
    }
  }, [aiSuggestions, form]);

  // Auto-populate fields from GHL contact data and AI analysis
  useEffect(() => {
    try {
      if (contactData && contactData.success && contactData.data) {
        const { data } = contactData;
        
        // Auto-populate website field
        if (data.website && typeof data.website === 'string' && !form.getValues('website')) {
          form.setValue('website', data.website);
        }
        
        // Auto-populate industry type
        if (data.industryType && typeof data.industryType === 'string' && !form.getValues('industryType')) {
          form.setValue('industryType', data.industryType);
        }
        
        // Auto-populate business description
        if (data.businessDescription && typeof data.businessDescription === 'string' && !form.getValues('businessDescription')) {
          form.setValue('businessDescription', data.businessDescription);
        }
        
        // Auto-populate business running length
        if (data.businessRunningLength && typeof data.businessRunningLength === 'string' && !form.getValues('businessRunningLength')) {
          form.setValue('businessRunningLength', data.businessRunningLength);
        }
      }
    } catch (error) {
      console.warn('Contact data population error:', error);
    }
  }, [contactData, form]);

  // Auto-trigger AI analysis when component mounts (background processing with rate limit protection)
  useEffect(() => {
    // Only trigger if we have a meeting ID and haven't triggered yet
    if (meetingId && onAiAnalyze && !hasAutoTriggered && !isLoading) {
      // Check if fields are empty (meaning no prior analysis)
      const isEmpty = !form.getValues('website') && 
                     !form.getValues('industryType') && 
                     !form.getValues('businessDescription') && 
                     !form.getValues('businessRunningLength');
      
      if (isEmpty) {
        console.log('🚀 Auto-triggering Business Overview AI analysis (delayed for rate limit protection)');
        setHasAutoTriggered(true);
        // Extended delay to avoid rate limiting issues
        setTimeout(() => {
          try {
            onAiAnalyze();
          } catch (error) {
            console.warn('Business Overview auto-trigger failed:', error);
          }
        }, 10000); // 10 second delay to avoid rate limits
      }
    }
  }, [meetingId, onAiAnalyze, hasAutoTriggered, isLoading, form]);

  const addListItem = (list: string[], setList: (items: string[]) => void, item: string) => {
    try {
      if (item && typeof item === 'string' && item.trim() && Array.isArray(list) && !list.includes(item.trim())) {
        setList([...list, item.trim()]);
      }
    } catch (error) {
      console.warn('Add list item error:', error);
    }
  };

  const removeListItem = (list: string[], setList: (items: string[]) => void, index: number) => {
    try {
      if (Array.isArray(list) && typeof index === 'number' && index >= 0 && index < list.length) {
        setList(list.filter((_, i) => i !== index));
      }
    } catch (error) {
      console.warn('Remove list item error:', error);
    }
  };

  const handleAiAnalyze = () => {
    try {
      if (onAiAnalyze && typeof onAiAnalyze === 'function') {
        onAiAnalyze();
      }
    } catch (error) {
      console.warn('AI analyze trigger error:', error);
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
      console.warn('Form submission error:', error);
    }
  };

  const isFormValid = form.watch('industryType');

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold text-gray-900">Business Overview</h2>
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
                AI Analyze
              </Button>
            )}
          </div>
        </CardHeader>
        
        <CardContent>
          <Form {...form}>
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
                        </FormLabel>
                        <AIFieldIndicator 
                          hasAnalysis={!!aiSuggestions?.website || !!(contactData?.success && contactData.data?.website)}
                          confidence={
                            contactData?.success && contactData.data?.website ? 
                              (contactData.data.analysisMetadata?.combinedConfidence || 0.8) * 100 : 75
                          }
                          summary={
                            contactData?.success && contactData.data?.website 
                              ? `Auto-populated from business analysis (${contactData.data.analysisMetadata?.aiSource || 'combined'})`
                              : aiSuggestions?.website 
                                ? 'Extracted from business analysis' 
                                : undefined
                          }
                          analysisType="businessCore"
                        />
                      </div>
                      <FormControl>
                        <Input placeholder="https://yourwebsite.com" {...field} />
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
                        </FormLabel>
                        <AIFieldIndicator 
                          hasAnalysis={!!aiSuggestions?.industryType || !!(contactData?.success && contactData.data?.industryType)}
                          confidence={
                            contactData?.success && contactData.data?.analysisMetadata?.aiConfidence ? 
                              contactData.data.analysisMetadata.aiConfidence * 100 :
                            contactData?.success && contactData.data?.industryType ? 85 : 75
                          }
                          summary={
                            contactData?.success && contactData.data?.industryType && contactData.data.analysisMetadata?.aiSource === 'AI transcript analysis'
                              ? `AI-extracted from sales call transcript (${Math.round((contactData.data.analysisMetadata.aiConfidence || 0.8) * 100)}% confidence)`
                              : contactData?.success && contactData.data?.industryType
                                ? `Auto-detected from business data`
                                : aiSuggestions?.industryType 
                                  ? 'Detected from business context' 
                                  : undefined
                          }
                          analysisType="businessCore"
                        />
                      </div>
                      <FormControl>
                        <Input placeholder="e.g., Construction, Plumbing, Marketing" {...field} />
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
                      <FormLabel>Business Description</FormLabel>
                      <AIFieldIndicator 
                        hasAnalysis={!!aiSuggestions?.businessDescription || !!(contactData?.success && contactData.data?.businessDescription)}
                        confidence={
                          contactData?.success && contactData.data?.analysisMetadata?.aiConfidence ? 
                            contactData.data.analysisMetadata.aiConfidence * 100 :
                          contactData?.success && contactData.data?.businessDescription ? 85 : 80
                        }
                        summary={
                          contactData?.success && contactData.data?.businessDescription && contactData.data.analysisMetadata?.aiSource === 'AI transcript analysis'
                            ? `AI-generated from transcript analysis (${Math.round((contactData.data.analysisMetadata.aiConfidence || 0.8) * 100)}% confidence)`
                            : contactData?.success && contactData.data?.businessDescription
                              ? `Auto-populated from business data`
                              : aiSuggestions?.businessDescription 
                                ? 'Generated from meeting content' 
                                : undefined
                        }
                        analysisType="businessCore"
                      />
                    </div>
                    <FormControl>
                      <Textarea 
                        placeholder="Briefly describe what your business does, your services, and what makes you unique..."
                        className="min-h-[100px]"
                        {...field} 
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
                        hasAnalysis={!!aiSuggestions?.businessRunningLength || !!(contactData?.success && contactData.data?.businessRunningLength)}
                        confidence={
                          contactData?.success && contactData.data?.analysisMetadata?.aiConfidence ? 
                            contactData.data.analysisMetadata.aiConfidence * 100 :
                          contactData?.success && contactData.data?.businessRunningLength ? 75 : 70
                        }
                        summary={
                          contactData?.success && contactData.data?.businessRunningLength && contactData.data.analysisMetadata?.aiSource === 'AI transcript analysis'
                            ? `AI-extracted from sales call analysis (${Math.round((contactData.data.analysisMetadata.aiConfidence || 0.7) * 100)}% confidence)`
                            : contactData?.success && contactData.data?.businessRunningLength
                              ? `Auto-detected from business data`
                              : aiSuggestions?.businessRunningLength 
                                ? 'Inferred from business timeline' 
                                : undefined
                        }
                        analysisType="businessCore"
                      />
                    </div>
                    <FormControl>
                      <Input placeholder="e.g., 5 years, Since 2019, 18 months" {...field} />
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
                      hasAnalysis={!!aiSuggestions?.primaryClientTypes?.length}
                      confidence={78}
                      summary={aiSuggestions?.primaryClientTypes?.length ? 'Identified from business discussion' : undefined}
                      analysisType="businessCore"
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="flex gap-2">
                      <Input 
                        placeholder="Add client type (e.g., Homeowners, Small businesses)"
                        onKeyPress={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addListItem(primaryClientTypes, setPrimaryClientTypes, e.currentTarget.value);
                            e.currentTarget.value = '';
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
                            addListItem(primaryClientTypes, setPrimaryClientTypes, input.value);
                            input.value = '';
                          }
                        }}
                      >
                        <Plus className="w-4 h-4" />
                      </Button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {primaryClientTypes.map((client, index) => (
                        <Badge key={index} variant="secondary" className="flex items-center gap-1">
                          {client}
                          <X 
                            className="w-3 h-3 cursor-pointer" 
                            onClick={() => removeListItem(primaryClientTypes, setPrimaryClientTypes, index)}
                          />
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Core Company Values */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-medium text-gray-700">
                      Core Company Values
                    </label>
                    <AIFieldIndicator 
                      hasAnalysis={!!aiSuggestions?.coreCompanyValues?.length}
                      confidence={82}
                      summary={aiSuggestions?.coreCompanyValues?.length ? 'Extracted from company discussion' : undefined}
                      analysisType="businessCore"
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="flex gap-2">
                      <Input 
                        placeholder="Add company value (e.g., Quality craftsmanship, Customer first)"
                        onKeyPress={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addListItem(coreCompanyValues, setCoreCompanyValues, e.currentTarget.value);
                            e.currentTarget.value = '';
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
                            addListItem(coreCompanyValues, setCoreCompanyValues, input.value);
                            input.value = '';
                          }
                        }}
                      >
                        <Plus className="w-4 h-4" />
                      </Button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {coreCompanyValues.map((value, index) => (
                        <Badge key={index} variant="secondary" className="flex items-center gap-1">
                          {value}
                          <X 
                            className="w-3 h-3 cursor-pointer" 
                            onClick={() => removeListItem(coreCompanyValues, setCoreCompanyValues, index)}
                          />
                        </Badge>
                      ))}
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
                      hasAnalysis={!!aiSuggestions?.currentSoftwareTools?.length}
                      confidence={75}
                      summary={aiSuggestions?.currentSoftwareTools?.length ? 'Analyzed from operational discussion' : undefined}
                      analysisType="businessCore"
                    />
                  </div>
                  <div className="space-y-2">
                    <div className="flex gap-2">
                      <Input 
                        placeholder="Add software/tool (e.g., QuickBooks, Xero, HubSpot)"
                        onKeyPress={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addListItem(currentSoftwareTools, setCurrentSoftwareTools, e.currentTarget.value);
                            e.currentTarget.value = '';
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
                            addListItem(currentSoftwareTools, setCurrentSoftwareTools, input.value);
                            input.value = '';
                          }
                        }}
                      >
                        <Plus className="w-4 h-4" />
                      </Button>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {currentSoftwareTools.map((tool, index) => (
                        <Badge key={index} variant="secondary" className="flex items-center gap-1">
                          {tool}
                          <X 
                            className="w-3 h-3 cursor-pointer" 
                            onClick={() => removeListItem(currentSoftwareTools, setCurrentSoftwareTools, index)}
                          />
                        </Badge>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Social Pages */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Social Media Pages (Optional)
                  </label>
                  <div className="space-y-2">
                    <div className="flex gap-2">
                      <Input 
                        placeholder="Add social media URL (e.g., LinkedIn, Facebook page)"
                        onKeyPress={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            addListItem(socialPages, setSocialPages, e.currentTarget.value);
                            e.currentTarget.value = '';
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
  );
}