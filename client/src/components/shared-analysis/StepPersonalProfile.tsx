// Step 1: Personal Profile component for 6-step shared analysis workflow
import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, Sparkles, CheckCircle } from 'lucide-react';
import { personalProfileSchema, PersonalProfile } from '../../../../shared/types/sharedAnalysisWorkflow';
import { Badge } from '@/components/ui/badge';

interface StepPersonalProfileProps {
  shareToken: string;
  initialData?: Partial<PersonalProfile>;
  onDataChange: (data: Partial<PersonalProfile>) => void;
  onNext: () => void;
  onAiAnalyze?: () => void;
  isLoading?: boolean;
  aiSuggestions?: Partial<PersonalProfile>;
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
  
  const form = useForm<PersonalProfile>({
    resolver: zodResolver(personalProfileSchema),
    defaultValues: {
      fullName: initialData?.fullName || '',
      email: initialData?.email || '',
      mobile: initialData?.mobile || '',
      birthday: initialData?.birthday || '',
      passions: initialData?.passions || '',
      personality: initialData?.personality || '',
      techComfortLevel: initialData?.techComfortLevel || undefined,
      freeTimeActivities: initialData?.freeTimeActivities || '',
      currentReading: initialData?.currentReading || '',
    },
  });

  // Watch for form changes and auto-save
  const watchedData = form.watch();
  useEffect(() => {
    const validData = personalProfileSchema.partial().safeParse(watchedData);
    if (validData.success) {
      onDataChange(validData.data);
    }
  }, [watchedData, onDataChange]);

  // Apply AI suggestions when available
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

  const handleAiAnalyze = () => {
    if (onAiAnalyze) {
      onAiAnalyze();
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
                AI Analyze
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
                        <Input placeholder="Enter your full name" {...field} />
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
                        <FormLabel>Passions & Interests</FormLabel>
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
                        <FormLabel>Personality & Communication Style</FormLabel>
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
                          <FormLabel>Technology Comfort Level</FormLabel>
                          <Select onValueChange={field.onChange} defaultValue={field.value}>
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
                          <FormLabel>Current Reading/Learning</FormLabel>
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
                        <FormLabel>Free Time Activities</FormLabel>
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