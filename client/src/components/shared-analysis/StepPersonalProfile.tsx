// Step 1: Personal Profile component for 6-step shared analysis workflow
import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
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
import { apiRequest, queryClient } from '@/lib/queryClient';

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
  passionAnalysis?: {
    confidence: number;
    sourceQuotes: Array<{
      quote: string;
      speaker: string;
      timestamp?: string;
      reason: string;
      confidence: number;
    }>;
    summary: string;
  };
  personalityAnalysis?: {
    confidence: number;
    sourceQuotes: Array<{
      quote: string;
      speaker: string;
      timestamp?: string;
      reason: string;
      confidence: number;
    }>;
    summary: string;
  };
  techComfortAnalysis?: {
    confidence: number;
    sourceQuotes: Array<{
      quote: string;
      speaker: string;
      timestamp?: string;
      reason: string;
      confidence: number;
    }>;
    summary: string;
  };
  currentReadingAnalysis?: {
    confidence: number;
    sourceQuotes: Array<{
      quote: string;
      speaker: string;
      timestamp?: string;
      reason: string;
      confidence: number;
    }>;
    summary: string;
  };
  freeTimeAnalysis?: {
    confidence: number;
    sourceQuotes: Array<{
      quote: string;
      speaker: string;
      timestamp?: string;
      reason: string;
      confidence: number;
    }>;
    summary: string;
  };
}

export function StepPersonalProfile({
  shareToken,
  initialData,
  onDataChange,
  onNext,
  onAiAnalyze,
  isLoading = false,
  aiSuggestions
}: StepPersonalProfileProps) {
  const [hasAiAnalyzed, setHasAiAnalyzed] = useState(false);
  const [prefilledMetadata, setPrefilledMetadata] = useState<PrefilledMetadata>({});
  const [aiAnalysisMetadata, setAiAnalysisMetadata] = useState<any>({});
  
  const form = useForm<PersonalProfile>({
    resolver: zodResolver(personalProfileSchema),
    defaultValues: {
      fullName: '',
      email: '',
      mobile: '',
      birthday: '',
      passions: '',
      personality: '',
      techComfortLevel: undefined,
      freeTimeActivities: '',
      currentReading: '',
    },
  });

  // Use React Query to fetch step data (auto-refetches when cache is invalidated)
  const { data: stepDataResponse } = useQuery({
    queryKey: [`/api/shared-workflow/${shareToken}/step/1/data`],
    queryFn: () => apiRequest(`/api/shared-workflow/${shareToken}/step/1/data`, { method: 'GET' }),
    enabled: !!shareToken,
    staleTime: 0, // Always refetch when cache is invalidated
  });

  // Update form when step data changes
  useEffect(() => {
    if (stepDataResponse?.stepData) {
      const stepData = stepDataResponse.stepData;
      console.log('📋 Step 1 data updated from React Query:', stepData);
      
      // Set contact information explicitly
      if (stepData.fullName) {
        form.setValue('fullName', stepData.fullName);
        console.log('✅ Set fullName:', stepData.fullName);
      }
      if (stepData.email) {
        form.setValue('email', stepData.email);
        console.log('✅ Set email:', stepData.email);
      }
      if (stepData.mobile) {
        form.setValue('mobile', stepData.mobile);
        console.log('✅ Set mobile:', stepData.mobile);
      }
      if (stepData.birthday) {
        form.setValue('birthday', stepData.birthday);
      }
      
      // Set AI-analyzed fields
      if (stepData.passions) {
        form.setValue('passions', stepData.passions);
      }
      if (stepData.personality) {
        form.setValue('personality', stepData.personality);
      }
      if (stepData.techComfortLevel) {
        form.setValue('techComfortLevel', stepData.techComfortLevel);
      }
      if (stepData.freeTimeActivities) {
        form.setValue('freeTimeActivities', stepData.freeTimeActivities);
      }
      if (stepData.currentReading) {
        form.setValue('currentReading', stepData.currentReading);
      }
    }
    
    if (stepDataResponse?.metadata) {
      setPrefilledMetadata(stepDataResponse.metadata);
      setAiAnalysisMetadata(stepDataResponse.metadata);
    }
  }, [stepDataResponse, form]);

  // Watch for form changes and auto-save
  const watchedData = form.watch();
  useEffect(() => {
    const validData = personalProfileSchema.partial().safeParse(watchedData);
    if (validData.success) {
      onDataChange(validData.data);
    }
  }, [watchedData, onDataChange]);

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
      
      // Set contact information from initialData
      if (initialData.fullName) {
        form.setValue('fullName', initialData.fullName);
        console.log('✅ Set fullName from initialData:', initialData.fullName);
      }
      if (initialData.email) {
        form.setValue('email', initialData.email);
        console.log('✅ Set email from initialData:', initialData.email);
      }
      if (initialData.mobile) {
        form.setValue('mobile', initialData.mobile);
        console.log('✅ Set mobile from initialData:', initialData.mobile);
      }
      if (initialData.birthday) {
        form.setValue('birthday', initialData.birthday);
      }
      
      // Set other fields as well
      if (initialData.passions) {
        form.setValue('passions', initialData.passions);
      }
      if (initialData.personality) {
        form.setValue('personality', initialData.personality);
      }
      if (initialData.techComfortLevel) {
        form.setValue('techComfortLevel', initialData.techComfortLevel);
      }
      if (initialData.freeTimeActivities) {
        form.setValue('freeTimeActivities', initialData.freeTimeActivities);
      }
      if (initialData.currentReading) {
        form.setValue('currentReading', initialData.currentReading);
      }
    }
  }, [initialData, form]);

  // Handle AI analysis and cache invalidation
  const handleAiAnalyze = async () => {
    if (onAiAnalyze) {
      await onAiAnalyze();
      // Invalidate the cache after AI analysis to refresh the data
      setTimeout(() => {
        queryClient.invalidateQueries({ queryKey: [`/api/shared-workflow/${shareToken}/step/1/data`] });
      }, 2000);
    }
  };

  const onSubmit = (data: PersonalProfile) => {
    onDataChange(data);
    onNext();
  };

  const isFormValid = form.formState.isValid;
  const requiredFieldsComplete = form.watch('fullName') && form.watch('email') && form.watch('mobile');

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold text-gray-900">Personal Profile</h2>
        <p className="text-gray-600">
          Let's start by confirming your personal information. We'll use AI to extract additional insights from your meeting.
        </p>
      </div>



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
                      <FormLabel className="flex items-center gap-2">
                        Full Name
                        <Badge variant="destructive" className="text-xs">Required</Badge>
                      </FormLabel>
                      <FormControl>
                        <Input 
                          placeholder="Enter your full name" 
                          {...field}
                          onBlur={(e) => {
                            const capitalizedValue = capitalizeName(e.target.value);
                            field.onChange(capitalizedValue);
                            field.onBlur(); // Ensure original onBlur is called
                          }}
                        />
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
                        <FormLabel className="flex items-center gap-2">
                          Email Address
                          <Badge variant="destructive" className="text-xs">Required</Badge>
                        </FormLabel>
                        <FormControl>
                          <Input type="email" placeholder="your@email.com" {...field} />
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
                        <FormLabel className="flex items-center gap-2">
                          Mobile Phone
                          <Badge variant="destructive" className="text-xs">Required</Badge>
                        </FormLabel>
                        <FormControl>
                          <Input placeholder="+61 xxx xxx xxx" {...field} />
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
                        <Input type="date" {...field} />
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
                
                <div className="space-y-4">
                  <FormField
                    control={form.control}
                    name="passions"
                    render={({ field }) => (
                      <FormItem>
                        <div className="flex items-center justify-between mb-2">
                          <FormLabel>Passions & Interests</FormLabel>
                          <AIFieldIndicator
                            hasAnalysis={(form.watch('passions')?.length || 0) > 5 || !!aiAnalysisMetadata?.passionAnalysis}
                            confidence={aiAnalysisMetadata?.passionAnalysis?.confidence || prefilledMetadata.passionAnalysis?.confidence || prefilledMetadata.confidence || 85}
                            evidence={aiAnalysisMetadata?.passionAnalysis?.sourceQuotes || prefilledMetadata.passionAnalysis?.sourceQuotes}
                            analysisType="passion"
                            summary={aiAnalysisMetadata?.passionAnalysis?.summary || prefilledMetadata.passionAnalysis?.summary || 'AI-analyzed from meeting discussion'}
                          />
                        </div>
                        <FormControl>
                          <Textarea 
                            placeholder="What are you passionate about? What drives you?"
                            className="min-h-[80px]"
                            {...field} 
                          />
                        </FormControl>

                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={form.control}
                    name="personality"
                    render={({ field }) => (
                      <FormItem>
                        <div className="flex items-center justify-between mb-2">
                          <FormLabel>Personality & Communication Style</FormLabel>
                          <AIFieldIndicator
                            hasAnalysis={(form.watch('personality')?.length || 0) > 5 || !!aiAnalysisMetadata?.personalityAnalysis}
                            confidence={aiAnalysisMetadata?.personalityAnalysis?.confidence || prefilledMetadata.personalityAnalysis?.confidence || prefilledMetadata.confidence || 88}
                            evidence={aiAnalysisMetadata?.personalityAnalysis?.sourceQuotes || prefilledMetadata.personalityAnalysis?.sourceQuotes}
                            analysisType="personality"
                            summary={aiAnalysisMetadata?.personalityAnalysis?.summary || prefilledMetadata.personalityAnalysis?.summary || 'AI-analyzed from meeting discussion'}
                          />
                        </div>
                        <FormControl>
                          <Textarea 
                            placeholder="How would you describe your personality and communication style?"
                            className="min-h-[80px]"
                            {...field} 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="techComfortLevel"
                      render={({ field }) => (
                        <FormItem>
                          <div className="flex items-center justify-between mb-2">
                            <FormLabel>Technology Comfort Level</FormLabel>
                            <AIFieldIndicator
                              hasAnalysis={!!form.watch('techComfortLevel') || !!aiAnalysisMetadata?.techComfortAnalysis}
                              confidence={aiAnalysisMetadata?.techComfortAnalysis?.confidence || prefilledMetadata.techComfortAnalysis?.confidence || prefilledMetadata.confidence || 82}
                              evidence={aiAnalysisMetadata?.techComfortAnalysis?.sourceQuotes || prefilledMetadata.techComfortAnalysis?.sourceQuotes}
                              analysisType="techComfort"
                              summary={aiAnalysisMetadata?.techComfortAnalysis?.summary || prefilledMetadata.techComfortAnalysis?.summary || 'AI-analyzed from meeting discussion'}
                            />
                          </div>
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
                      )}
                    />

                    <FormField
                      control={form.control}
                      name="currentReading"
                      render={({ field }) => (
                        <FormItem>
                          <div className="flex items-center justify-between mb-2">
                            <FormLabel>Current Reading/Learning</FormLabel>
                            <AIFieldIndicator
                              hasAnalysis={(form.watch('currentReading')?.length || 0) > 3 || !!aiAnalysisMetadata?.currentReadingAnalysis}
                              confidence={aiAnalysisMetadata?.currentReadingAnalysis?.confidence || prefilledMetadata.currentReadingAnalysis?.confidence || prefilledMetadata.confidence || 80}
                              evidence={aiAnalysisMetadata?.currentReadingAnalysis?.sourceQuotes || prefilledMetadata.currentReadingAnalysis?.sourceQuotes}
                              analysisType="currentReading"
                              summary={aiAnalysisMetadata?.currentReadingAnalysis?.summary || prefilledMetadata.currentReadingAnalysis?.summary || 'AI-analyzed from meeting discussion'}
                            />
                          </div>
                          <FormControl>
                            <Input placeholder="What are you currently reading or learning?" {...field} />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={form.control}
                    name="freeTimeActivities"
                    render={({ field }) => (
                      <FormItem>
                        <div className="flex items-center justify-between mb-2">
                          <FormLabel>Free Time Activities</FormLabel>
                          <AIFieldIndicator
                            hasAnalysis={(form.watch('freeTimeActivities')?.length || 0) > 5 || !!aiAnalysisMetadata?.freeTimeAnalysis}
                            confidence={aiAnalysisMetadata?.freeTimeAnalysis?.confidence || prefilledMetadata.freeTimeAnalysis?.confidence || prefilledMetadata.confidence || 75}
                            evidence={aiAnalysisMetadata?.freeTimeAnalysis?.sourceQuotes || prefilledMetadata.freeTimeAnalysis?.sourceQuotes}
                            analysisType="freeTime"
                            summary={aiAnalysisMetadata?.freeTimeAnalysis?.summary || prefilledMetadata.freeTimeAnalysis?.summary || 'AI-analyzed from meeting discussion'}
                          />
                        </div>
                        <FormControl>
                          <Textarea 
                            placeholder="What do you enjoy doing in your free time?"
                            className="min-h-[60px]"
                            {...field} 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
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
                        {[form.watch('fullName'), form.watch('email'), form.watch('mobile')].filter(Boolean).length}/3 required fields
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
                  Continue to Business Overview
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}