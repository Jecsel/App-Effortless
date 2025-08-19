import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Brain, Loader2, Sparkles } from 'lucide-react';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';

// Tier 1 schema - just the essentials
const tierOneSchema = z.object({
  fullName: z.string().min(2, 'Full name must be at least 2 characters'),
  email: z.string().email('Please enter a valid email address'),
  mobile: z.string().min(10, 'Please enter a valid mobile number'),
  website: z.string().optional().refine((val) => !val || val === '' || z.string().url().safeParse(val).success, {
    message: 'Please enter a valid website URL'
  }),
  industry: z.string().min(1, 'Please select an industry'),
});

type TierOneData = z.infer<typeof tierOneSchema>;

interface IndustryDetection {
  suggested: string;
  confidence: number;
  alternatives: string[];
  reasoning: string;
}

interface TierOneGatewayProps {
  onContinue: (data: TierOneData) => void;
  initialData?: Partial<TierOneData>;
  industryDetection?: IndustryDetection;
  isDetectingIndustry?: boolean;
}

// Industry options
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

export function TierOneGateway({ 
  onContinue, 
  initialData = {}, 
  industryDetection,
  isDetectingIndustry = false 
}: TierOneGatewayProps) {
  const [autoSaveStatus, setAutoSaveStatus] = useState<'saved' | 'saving' | 'idle'>('idle');

  // Define formatting functions first
  const formatName = (value: string) => {
    // Format name to proper case with special case handling
    return value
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

  const form = useForm<TierOneData>({
    resolver: zodResolver(tierOneSchema),
    defaultValues: {
      fullName: initialData.fullName ? formatName(initialData.fullName) : '',
      email: initialData.email || '',
      mobile: initialData.mobile || '',
      website: initialData.website || '',
      industry: initialData.industry || '',
    },
  });

  // Auto-save functionality
  useEffect(() => {
    const subscription = form.watch((values) => {
      if (values.fullName || values.email || values.mobile || values.website || values.industry) {
        setAutoSaveStatus('saving');
        
        // Save to localStorage
        localStorage.setItem('tierOneData', JSON.stringify(values));
        
        // Simulate save delay
        setTimeout(() => {
          setAutoSaveStatus('saved');
          setTimeout(() => setAutoSaveStatus('idle'), 2000);
        }, 500);
      }
    });

    return () => subscription.unsubscribe();
  }, [form]);

  // Load from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('tierOneData');
    if (saved && !initialData.fullName) {
      try {
        const savedData = JSON.parse(saved);
        form.reset(savedData);
      } catch (error) {
        console.error('Failed to load saved data:', error);
      }
    }
  }, [form, initialData.fullName]);

  // Update industry when AI detection completes
  useEffect(() => {
    if (industryDetection?.suggested) {
      form.setValue('industry', industryDetection.suggested);
      // Trigger form revalidation
      form.trigger('industry');
    }
  }, [industryDetection, form]);

  const onSubmit = (data: TierOneData) => {
    localStorage.removeItem('tierOneData'); // Clear saved data on successful submit
    onContinue(data);
  };



  const getConfidenceColor = (confidence: number) => {
    if (confidence >= 80) return 'bg-green-100 text-green-700 border-green-200';
    if (confidence >= 60) return 'bg-yellow-100 text-yellow-700 border-yellow-200';
    return 'bg-red-100 text-red-700 border-red-200';
  };

  const formatPhoneNumber = (value: string) => {
    // Simple phone formatting for mobile-friendly input
    const phoneNumber = value.replace(/[^\d]/g, '');
    if (phoneNumber.length <= 3) return phoneNumber;
    if (phoneNumber.length <= 6) return `(${phoneNumber.slice(0, 3)}) ${phoneNumber.slice(3)}`;
    return `(${phoneNumber.slice(0, 3)}) ${phoneNumber.slice(3, 6)}-${phoneNumber.slice(6, 10)}`;
  };

  return (
    <Card className="w-full max-w-2xl mx-auto shadow-lg">
      <CardHeader className="text-center bg-gradient-to-r from-blue-50 to-purple-50">
        <div className="flex items-center justify-center gap-2 mb-2">
          <Sparkles className="h-6 w-6 text-blue-600" />
          <CardTitle className="text-2xl font-bold text-gray-900">
            Quick Contact Setup
          </CardTitle>
        </div>
        <p className="text-gray-600">
          Just 5 essential details to get started - we'll handle the rest with AI
        </p>
        
        {/* Auto-save indicator */}
        <div className="flex items-center justify-center gap-2 mt-2">
          {autoSaveStatus === 'saving' && (
            <div className="flex items-center gap-1 text-sm text-blue-600">
              <Loader2 className="h-3 w-3 animate-spin" />
              Saving...
            </div>
          )}
          {autoSaveStatus === 'saved' && (
            <div className="flex items-center gap-1 text-sm text-green-600">
              ✓ Auto-saved
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent className="p-6">
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            
            {/* Full Name Field */}
            <FormField
              control={form.control}
              name="fullName"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-lg font-medium">Full Name</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      placeholder="John Smith"
                      className="text-lg p-4 border-2 focus:border-blue-500 transition-colors"
                      autoComplete="name"
                      onBlur={(e) => {
                        // Format the name when user leaves the field
                        const formatted = formatName(e.target.value);
                        field.onChange(formatted);
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Email Field */}
            <FormField
              control={form.control}
              name="email"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-lg font-medium">Email Address</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="email"
                      placeholder="john@smithelectrical.com"
                      className="text-lg p-4 border-2 focus:border-blue-500 transition-colors"
                      autoComplete="email"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Mobile Field with formatting */}
            <FormField
              control={form.control}
              name="mobile"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-lg font-medium">Mobile Phone</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="tel"
                      placeholder="(555) 123-4567"
                      className="text-lg p-4 border-2 focus:border-blue-500 transition-colors"
                      autoComplete="tel"
                      onChange={(e) => {
                        const formatted = formatPhoneNumber(e.target.value);
                        field.onChange(formatted);
                      }}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Company Website Field */}
            <FormField
              control={form.control}
              name="website"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-lg font-medium">Company Website</FormLabel>
                  <FormControl>
                    <Input
                      {...field}
                      type="url"
                      placeholder="https://smithelectrical.com"
                      className="text-lg p-4 border-2 focus:border-blue-500 transition-colors"
                      autoComplete="url"
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Smart Industry Field */}
            <FormField
              control={form.control}
              name="industry"
              render={({ field }) => (
                <FormItem>
                  <FormLabel className="text-lg font-medium flex items-center gap-2">
                    Industry Type
                    {isDetectingIndustry && (
                      <div className="flex items-center gap-1">
                        <Brain className="h-4 w-4 text-blue-500 animate-pulse" />
                        <span className="text-sm text-blue-600">AI detecting...</span>
                      </div>
                    )}
                  </FormLabel>
                  
                  {/* AI Confidence Badge */}
                  {industryDetection && !isDetectingIndustry && (
                    <div className="mb-2">
                      <Badge 
                        variant="outline" 
                        className={`${getConfidenceColor(industryDetection.confidence)} text-xs`}
                      >
                        <Brain className="h-3 w-3 mr-1" />
                        AI: {industryDetection.confidence}% confident
                      </Badge>
                      {industryDetection.reasoning && (
                        <p className="text-xs text-gray-500 mt-1">
                          {industryDetection.reasoning}
                        </p>
                      )}
                    </div>
                  )}

                  <FormControl>
                    <Select 
                      value={field.value} 
                      onValueChange={field.onChange}
                    >
                      <SelectTrigger className="text-lg p-4 border-2 focus:border-blue-500">
                        <SelectValue placeholder="Select your industry..." />
                      </SelectTrigger>
                      <SelectContent className="max-h-48">
                        {/* Show AI suggested industry first if available */}
                        {industryDetection?.suggested && (
                          <>
                            <SelectItem 
                              value={industryDetection.suggested}
                              className="font-medium bg-blue-50"
                            >
                              <div className="flex items-center gap-2">
                                <Brain className="h-4 w-4 text-blue-500" />
                                {industryDetection.suggested} (AI Suggested)
                              </div>
                            </SelectItem>
                            {industryDetection.alternatives.length > 0 && (
                              <div className="px-2 py-1 text-xs text-gray-500 font-medium">
                                Other Options:
                              </div>
                            )}
                          </>
                        )}
                        
                        {/* All industries */}
                        {tradieIndustries
                          .filter(industry => industry !== industryDetection?.suggested)
                          .map((industry) => (
                            <SelectItem key={industry} value={industry}>
                              {industry}
                            </SelectItem>
                          ))}
                      </SelectContent>
                    </Select>
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Continue Button */}
            <div className="pt-4">
              <Button 
                type="submit" 
                size="lg" 
                className="w-full bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white font-semibold py-4 text-lg shadow-lg"
                disabled={!form.formState.isValid || isDetectingIndustry}
              >
                <div className="flex items-center gap-2">
                  Continue with AI Assistance
                  <Sparkles className="h-5 w-5" />
                </div>
              </Button>
              
              <p className="text-center text-sm text-gray-500 mt-2">
                Next: AI will analyze your meeting to pre-fill most fields
              </p>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}