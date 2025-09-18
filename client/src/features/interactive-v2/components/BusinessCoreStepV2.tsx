/**
 * Business Core Step V2 Component
 * 
 * Step 2: Business Core component for Interactive V2 workflow.
 * Replicates V1 UI design but uses V2 architecture with complete separation.
 * 
 * Features:
 * - V2 Architecture: No V1 imports or dependencies
 * - shadcn Form + react-hook-form with zodResolver validation
 * - V2 types from shared/types/interactiveV2.ts
 * - Presentational component with debounced updates (parent handles API)
 * - Configurable auto-save behavior with manual save option
 * - Comprehensive data-testid attributes
 * - Loading states and error handling
 * - Pixel-perfect V1 UI recreation
 */

import { useEffect, useCallback, useRef } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { 
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage
} from '@/components/ui/form';
import { 
  Building2, 
  Globe, 
  Users, 
  Heart, 
  Settings, 
  Share2,
  Target,
  DollarSign,
  AlertTriangle,
  Trophy,
  BarChart3,
  Lightbulb,
  Award,
  Plus,
  X,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Save
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { 
  BusinessCoreV2, 
  BusinessCoreSchemaV2,
  SocialPageV2,
  INDUSTRY_TYPES_V2,
  BUSINESS_RUNNING_LENGTH_OPTIONS,
  DEFAULT_BUSINESS_CORE_V2 
} from '@shared/types/interactiveV2';

// =============================================================================
// COMPONENT INTERFACES
// =============================================================================

interface BusinessCoreStepV2Props {
  data: BusinessCoreV2;
  onUpdate: (data: BusinessCoreV2) => void;
  isLoading?: boolean;
  className?: string;
  readOnly?: boolean;
  showValidation?: boolean;
  autoSave?: boolean;
  workflowId?: string;
}

// =============================================================================
// SAMPLE DATA FOR SELECTION (V1 UI COMPATIBLE)
// =============================================================================

const SAMPLE_CLIENT_TYPES = [
  'Homeowners', 'Small Businesses', 'Commercial Properties', 'Property Managers',
  'General Contractors', 'Architects', 'Real Estate Agents', 'Government Agencies',
  'Insurance Companies', 'Property Developers', 'Retail Stores', 'Restaurants',
  'Office Buildings', 'Healthcare Facilities', 'Educational Institutions'
];

const SAMPLE_COMPANY_VALUES = [
  'Quality Workmanship', 'Customer Service', 'Reliability', 'Innovation',
  'Transparency', 'Safety First', 'Sustainability', 'Team Collaboration',
  'Continuous Improvement', 'Community Focus', 'Integrity', 'Excellence',
  'Accountability', 'Professionalism', 'Trust', 'Efficiency'
];

const SAMPLE_SOFTWARE_TOOLS = [
  'Xero', 'QuickBooks', 'MYOB', 'ServiceM8', 'Fergus', 'Tradify',
  'Microsoft Office', 'Google Workspace', 'Slack', 'Trello',
  'Canva', 'Adobe Creative Suite', 'CRM Systems', 'Project Management Tools',
  'Email Marketing', 'Social Media Management', 'Invoicing Software', 'Calendar Apps'
];

const SAMPLE_CURRENT_CHALLENGES = [
  'Finding Quality Staff', 'Managing Cash Flow', 'Marketing & Lead Generation',
  'Administrative Burden', 'Customer Communication', 'Pricing Strategy',
  'Time Management', 'Technology Adoption', 'Regulatory Compliance',
  'Supply Chain Issues', 'Competition', 'Scaling Operations',
  'Quality Control', 'Customer Retention', 'Project Management'
];

const SAMPLE_BUSINESS_GOALS = [
  'Increase Revenue', 'Expand Team', 'Improve Efficiency', 'Better Customer Service',
  'Market Expansion', 'Technology Upgrade', 'Process Improvement', 'Brand Recognition',
  'Cost Reduction', 'Quality Enhancement', 'Sustainability', 'Innovation',
  'Partnership Development', 'Skills Development', 'Automation Implementation'
];

const SAMPLE_SUCCESS_METRICS = [
  'Revenue Growth', 'Customer Satisfaction', 'Job Completion Time', 'Profit Margins',
  'Repeat Business Rate', 'Lead Conversion Rate', 'Employee Retention', 'Safety Record',
  'Quality Scores', 'On-time Delivery', 'Cost per Project', 'Market Share',
  'Customer Acquisition Cost', 'Net Promoter Score', 'Productivity Metrics'
];

const SAMPLE_COMPETITIVE_ADVANTAGES = [
  'Superior Quality', 'Competitive Pricing', 'Fast Turnaround', 'Excellent Service',
  'Local Expertise', 'Advanced Technology', 'Experienced Team', 'Strong Reputation',
  'Specialized Skills', 'Comprehensive Services', 'Warranty & Guarantees', 'Relationships',
  'Innovation', 'Reliability', 'Sustainability Practices', 'Certifications'
];

const SOCIAL_PLATFORMS = [
  'Facebook', 'Instagram', 'LinkedIn', 'Twitter', 'TikTok', 
  'YouTube', 'Google Business Profile', 'Website Blog'
];

// =============================================================================
// DEBOUNCING HOOK
// =============================================================================

function useDebounce<T extends (...args: any[]) => any>(callback: T, delay: number) {
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  
  const debouncedCallback = useCallback(
    (...args: Parameters<T>) => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
      
      timeoutRef.current = setTimeout(() => {
        callback(...args);
      }, delay);
    },
    [callback, delay]
  );
  
  useEffect(() => {
    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, []);
  
  return debouncedCallback;
}

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export function BusinessCoreStepV2({
  data,
  onUpdate,
  isLoading = false,
  className,
  readOnly = false,
  showValidation = true,
  autoSave = true,
  workflowId,
}: BusinessCoreStepV2Props) {
  // Initialize form with zodResolver and V2 schema
  const form = useForm<BusinessCoreV2>({
    resolver: zodResolver(BusinessCoreSchemaV2),
    defaultValues: {
      ...DEFAULT_BUSINESS_CORE_V2,
      ...data,
    },
    mode: 'onChange',
  });

  // UseFieldArray for social pages management
  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: 'socialPages',
  });

  // Debounced update function to prevent high-frequency API calls
  const debouncedUpdate = useDebounce((newData: BusinessCoreV2) => {
    onUpdate(newData);
  }, 500); // 500ms debounce for optimal UX

  // Manual save handler for when autoSave is disabled
  const handleManualSave = useCallback(() => {
    const currentData = form.getValues();
    onUpdate(currentData as BusinessCoreV2);
  }, [form, onUpdate]);

  // Track dirty state for change detection - this approach handles nested objects properly
  const prevDirtyFieldsRef = useRef<any>({});
  
  // Watch for form changes using formState.dirtyFields (recommended for nested objects)
  useEffect(() => {
    if (readOnly) return;

    const subscription = form.watch((values, { type }) => {
      // Use formState.dirtyFields to detect any changes, including nested objects
      const dirtyFields = form.formState.dirtyFields;
      
      // Check if there are any dirty fields (this handles nested objects properly)
      const hasAnyDirtyFields = Object.keys(dirtyFields).length > 0;
      
      // For nested objects like socialPages, react-hook-form correctly tracks dirty state
      // even when object references are mutated in place
      const dirtyFieldsChanged = JSON.stringify(dirtyFields) !== JSON.stringify(prevDirtyFieldsRef.current);
      
      if (hasAnyDirtyFields && (dirtyFieldsChanged || autoSave)) {
        prevDirtyFieldsRef.current = dirtyFields;
        
        if (autoSave) {
          const currentData = form.getValues() as BusinessCoreV2;
          debouncedUpdate(currentData);
        }
        // If autoSave is false, user needs to manually save
      }
    });

    return () => subscription.unsubscribe();
  }, [form, autoSave, debouncedUpdate, readOnly]);

  // Update form when external data changes (avoid infinite loops)
  useEffect(() => {
    // Use JSON.stringify for external change detection as it's more reliable
    // for detecting deep changes in nested objects when data comes from props
    const currentFormDataStr = JSON.stringify(form.getValues());
    const externalDataStr = JSON.stringify({ ...DEFAULT_BUSINESS_CORE_V2, ...data });
    
    if (currentFormDataStr !== externalDataStr) {
      form.reset({ ...DEFAULT_BUSINESS_CORE_V2, ...data });
      // Reset dirty fields tracking when form is reset with external data
      prevDirtyFieldsRef.current = {};
    }
  }, [data, form]);

  // Helper to handle array field toggles (V1 UI pattern)
  const handleArrayFieldToggle = (field: keyof BusinessCoreV2, item: string) => {
    if (readOnly || isLoading) return;
    
    const currentArray = form.getValues(field) as string[];
    const updatedArray = currentArray.includes(item)
      ? currentArray.filter(i => i !== item)
      : [...currentArray, item];
    
    form.setValue(field, updatedArray, { 
      shouldValidate: true, 
      shouldDirty: true,
      shouldTouch: true 
    });
  };

  // Helper to add social page
  const addSocialPage = (platform: string) => {
    if (readOnly || isLoading) return;
    append({ platform, url: '', handle: '' });
  };

  // Form validation state - tie to actual Zod validation
  const formErrors = form.formState.errors;
  const hasErrors = Object.keys(formErrors).length > 0;
  const formIsValid = form.formState.isValid;
  const isDirty = form.formState.isDirty;
  
  // Calculate actual completion based on Zod schema requirements
  const watchedValues = form.watch();
  
  // Schema requires: industryType, businessDescription, businessRunningLength, primaryClientTypes (min 1), 
  // coreCompanyValues (min 1), revenueModel, currentChallenges (min 1), businessGoals (min 1), 
  // successMetrics (min 1), valueProposition, competitiveAdvantages (min 1)
  const requiredFieldsCompletion = [
    !!watchedValues.industryType,
    !!watchedValues.businessDescription?.trim(),
    !!watchedValues.businessRunningLength,
    watchedValues.primaryClientTypes?.length > 0,
    watchedValues.coreCompanyValues?.length > 0,
    !!watchedValues.revenueModel?.trim(),
    watchedValues.currentChallenges?.length > 0,
    watchedValues.businessGoals?.length > 0,
    watchedValues.successMetrics?.length > 0,
    !!watchedValues.valueProposition?.trim(),
    watchedValues.competitiveAdvantages?.length > 0
  ];
  
  const optionalFieldsCompletion = [
    !!watchedValues.website?.trim(),
    watchedValues.currentSoftwareTools?.length > 0,
    watchedValues.socialPages?.length > 0
  ];
  
  const completedRequired = requiredFieldsCompletion.filter(Boolean).length;
  const completedOptional = optionalFieldsCompletion.filter(Boolean).length;
  const totalRequired = requiredFieldsCompletion.length;
  const totalOptional = optionalFieldsCompletion.length;
  
  // Completion percentage: Required fields worth 80%, optional 20%
  const requiredWeight = 0.8;
  const optionalWeight = 0.2;
  const completionPercentage = Math.round(
    (completedRequired / totalRequired) * requiredWeight * 100 +
    (completedOptional / totalOptional) * optionalWeight * 100
  );
  
  // Ready to continue is based on actual form validation, not manual checks
  const isReadyToContinue = formIsValid && completedRequired === totalRequired;

  return (
    <div 
      className={cn('space-y-8 max-w-4xl mx-auto', className)}
      data-testid="business-core-step-v2"
    >
      {/* Header Section - V1 UI Recreation */}
      <div className="text-center space-y-4" data-testid="section-header">
        <div className="flex justify-center mb-6">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 border-2 border-primary/20">
            <Building2 className="h-8 w-8 text-primary" data-testid="icon-header-building" />
          </div>
        </div>
        <div className="space-y-2">
          <h1 className="text-3xl font-bold text-foreground" data-testid="title-business-core">
            Business Core
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto" data-testid="subtitle-business-core">
            Tell us about your business fundamentals, including your revenue model, challenges, goals, and competitive advantages
          </p>
        </div>
        
        {/* Progress Indicator */}
        {showValidation && (
          <div className="flex items-center justify-center space-x-4 pt-4" data-testid="section-progress">
            <div className="flex items-center space-x-2">
              {isLoading ? (
                <Loader2 className="h-4 w-4 animate-spin text-primary" data-testid="icon-loading" />
              ) : formIsValid ? (
                <CheckCircle2 className="h-4 w-4 text-green-500" data-testid="icon-valid" />
              ) : hasErrors ? (
                <AlertCircle className="h-4 w-4 text-red-500" data-testid="icon-error" />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-muted-foreground" data-testid="icon-pending" />
              )}
              <span className="text-sm font-medium" data-testid="text-completion-percentage">
                {completionPercentage}% Complete
              </span>
            </div>
            <Separator orientation="vertical" className="h-4" />
            <Badge 
              variant={isReadyToContinue ? 'default' : 'secondary'}
              data-testid="badge-status"
            >
              {isReadyToContinue ? 'Ready to Continue' : 'Required Fields Missing'}
            </Badge>
            {!autoSave && isDirty && (
              <>
                <Separator orientation="vertical" className="h-4" />
                <Button 
                  size="sm" 
                  onClick={handleManualSave}
                  disabled={isLoading}
                  data-testid="button-manual-save"
                >
                  <Save className="h-3 w-3 mr-1" />
                  Save Changes
                </Button>
              </>
            )}
          </div>
        )}
      </div>

      {/* Form Content */}
      <Form {...form}>
        <form className="space-y-8" data-testid="form-business-core">
          
          {/* Basic Business Information Card */}
          <Card className="shadow-md" data-testid="card-basic-business">
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center space-x-2 text-xl">
                <Building2 className="h-5 w-5 text-primary" data-testid="icon-basic-business" />
                <span>Business Information</span>
              </CardTitle>
              <CardDescription>
                Core business details and industry information
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Website URL */}
              <FormField
                control={form.control}
                name="website"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center space-x-2">
                      <Globe className="h-4 w-4" data-testid="icon-website" />
                      <span>Website URL</span>
                    </FormLabel>
                    <FormControl>
                      <Input
                        type="url"
                        placeholder="https://yourbusiness.com.au"
                        disabled={isLoading || readOnly}
                        data-testid="input-website"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      Optional: Your business website address
                    </FormDescription>
                    <FormMessage data-testid="error-website" />
                  </FormItem>
                )}
              />
              
              {/* Industry Type */}
              <FormField
                control={form.control}
                name="industryType"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-base font-medium">
                      Industry Type <span className="text-red-500">*</span>
                    </FormLabel>
                    <FormControl>
                      <div className="flex flex-wrap gap-2">
                        {INDUSTRY_TYPES_V2.map((industry) => (
                          <Button
                            key={industry}
                            type="button"
                            variant={field.value === industry ? "default" : "outline"}
                            size="sm"
                            className="h-auto py-2 px-3 text-sm"
                            disabled={readOnly || isLoading}
                            onClick={() => form.setValue('industryType', industry, { shouldValidate: true })}
                            data-testid={`button-industry-${industry.toLowerCase().replace(/\s+/g, '-')}`}
                          >
                            {industry}
                          </Button>
                        ))}
                      </div>
                    </FormControl>
                    <FormDescription>
                      Select the industry that best describes your business
                    </FormDescription>
                    <FormMessage data-testid="error-industry-type" />
                  </FormItem>
                )}
              />
              
              {/* Business Running Length */}
              <FormField
                control={form.control}
                name="businessRunningLength"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-base font-medium">
                      How long has your business been running? <span className="text-red-500">*</span>
                    </FormLabel>
                    <FormControl>
                      <div className="flex flex-wrap gap-2">
                        {BUSINESS_RUNNING_LENGTH_OPTIONS.map((length) => (
                          <Button
                            key={length}
                            type="button"
                            variant={field.value === length ? "default" : "outline"}
                            size="sm"
                            className="h-auto py-2 px-3 text-sm"
                            disabled={readOnly || isLoading}
                            onClick={() => form.setValue('businessRunningLength', length, { shouldValidate: true })}
                            data-testid={`button-business-length-${length}`}
                          >
                            {length.replace(/-/g, ' ')}
                          </Button>
                        ))}
                      </div>
                    </FormControl>
                    <FormDescription>
                      How long your business has been operating
                    </FormDescription>
                    <FormMessage data-testid="error-business-running-length" />
                  </FormItem>
                )}
              />
              
              {/* Business Description */}
              <FormField
                control={form.control}
                name="businessDescription"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-base font-medium">
                      Business Description <span className="text-red-500">*</span>
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Describe your business, what you do, and what makes you unique..."
                        disabled={isLoading || readOnly}
                        rows={4}
                        data-testid="textarea-business-description"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      Provide a detailed description of your business and services (minimum 10 characters)
                    </FormDescription>
                    <FormMessage data-testid="error-business-description" />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {/* Target Market & Revenue Card */}
          <Card className="shadow-md" data-testid="card-target-revenue">
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center space-x-2 text-xl">
                <Target className="h-5 w-5 text-primary" data-testid="icon-target-revenue" />
                <span>Target Market & Revenue</span>
              </CardTitle>
              <CardDescription>
                Who are your customers and how do you make money?
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Primary Client Types */}
              <FormField
                control={form.control}
                name="primaryClientTypes"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-base font-medium">
                      Primary Client Types <span className="text-red-500">*</span>
                    </FormLabel>
                    <FormControl>
                      <div className="flex flex-wrap gap-2">
                        {SAMPLE_CLIENT_TYPES.map((clientType) => {
                          const isSelected = field.value.includes(clientType);
                          return (
                            <Button
                              key={clientType}
                              type="button"
                              variant={isSelected ? "default" : "outline"}
                              size="sm"
                              className="h-auto py-2 px-3 text-sm"
                              disabled={readOnly || isLoading}
                              onClick={() => handleArrayFieldToggle('primaryClientTypes', clientType)}
                              data-testid={`button-client-type-${clientType.toLowerCase().replace(/\s+/g, '-')}`}
                            >
                              {clientType}
                              {isSelected && (
                                <X className="ml-1 h-3 w-3" data-testid={`icon-remove-client-type-${clientType.toLowerCase().replace(/\s+/g, '-')}`} />
                              )}
                            </Button>
                          );
                        })}
                      </div>
                    </FormControl>
                    <FormDescription data-testid="description-client-types">
                      Selected: {field.value.length} client types (minimum 1 required)
                    </FormDescription>
                    <FormMessage data-testid="error-primary-client-types" />
                  </FormItem>
                )}
              />

              {/* Revenue Model */}
              <FormField
                control={form.control}
                name="revenueModel"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center space-x-2 text-base font-medium">
                      <DollarSign className="h-4 w-4" data-testid="icon-revenue-model" />
                      <span>Revenue Model <span className="text-red-500">*</span></span>
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Describe how your business makes money (e.g., hourly rates, project fees, retainers, subscriptions, etc.)..."
                        disabled={isLoading || readOnly}
                        rows={3}
                        data-testid="textarea-revenue-model"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      Explain your pricing structure and how you generate revenue (minimum 10 characters)
                    </FormDescription>
                    <FormMessage data-testid="error-revenue-model" />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {/* Business Strategy Card */}
          <Card className="shadow-md" data-testid="card-business-strategy">
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center space-x-2 text-xl">
                <Lightbulb className="h-5 w-5 text-primary" data-testid="icon-business-strategy" />
                <span>Business Strategy</span>
              </CardTitle>
              <CardDescription>
                Your value proposition and competitive positioning
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Value Proposition */}
              <FormField
                control={form.control}
                name="valueProposition"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-base font-medium">
                      Value Proposition <span className="text-red-500">*</span>
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="What unique value do you provide to customers? What makes you different from competitors?"
                        disabled={isLoading || readOnly}
                        rows={3}
                        data-testid="textarea-value-proposition"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      Describe the unique value you provide to customers (minimum 10 characters)
                    </FormDescription>
                    <FormMessage data-testid="error-value-proposition" />
                  </FormItem>
                )}
              />

              {/* Competitive Advantages */}
              <FormField
                control={form.control}
                name="competitiveAdvantages"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center space-x-2 text-base font-medium">
                      <Award className="h-4 w-4" data-testid="icon-competitive-advantages" />
                      <span>Competitive Advantages <span className="text-red-500">*</span></span>
                    </FormLabel>
                    <FormControl>
                      <div className="flex flex-wrap gap-2">
                        {SAMPLE_COMPETITIVE_ADVANTAGES.map((advantage) => {
                          const isSelected = field.value.includes(advantage);
                          return (
                            <Button
                              key={advantage}
                              type="button"
                              variant={isSelected ? "default" : "outline"}
                              size="sm"
                              className="h-auto py-2 px-3 text-sm"
                              disabled={readOnly || isLoading}
                              onClick={() => handleArrayFieldToggle('competitiveAdvantages', advantage)}
                              data-testid={`button-competitive-advantage-${advantage.toLowerCase().replace(/\s+/g, '-')}`}
                            >
                              {advantage}
                              {isSelected && (
                                <X className="ml-1 h-3 w-3" data-testid={`icon-remove-competitive-advantage-${advantage.toLowerCase().replace(/\s+/g, '-')}`} />
                              )}
                            </Button>
                          );
                        })}
                      </div>
                    </FormControl>
                    <FormDescription data-testid="description-competitive-advantages">
                      Selected: {field.value.length} advantages (minimum 1 required)
                    </FormDescription>
                    <FormMessage data-testid="error-competitive-advantages" />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {/* Challenges & Goals Card */}
          <Card className="shadow-md" data-testid="card-challenges-goals">
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center space-x-2 text-xl">
                <Trophy className="h-5 w-5 text-primary" data-testid="icon-challenges-goals" />
                <span>Challenges & Goals</span>
              </CardTitle>
              <CardDescription>
                Current business challenges and future objectives
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Current Challenges */}
              <FormField
                control={form.control}
                name="currentChallenges"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center space-x-2 text-base font-medium">
                      <AlertTriangle className="h-4 w-4" data-testid="icon-current-challenges" />
                      <span>Current Challenges <span className="text-red-500">*</span></span>
                    </FormLabel>
                    <FormControl>
                      <div className="flex flex-wrap gap-2">
                        {SAMPLE_CURRENT_CHALLENGES.map((challenge) => {
                          const isSelected = field.value.includes(challenge);
                          return (
                            <Button
                              key={challenge}
                              type="button"
                              variant={isSelected ? "default" : "outline"}
                              size="sm"
                              className="h-auto py-2 px-3 text-sm"
                              disabled={readOnly || isLoading}
                              onClick={() => handleArrayFieldToggle('currentChallenges', challenge)}
                              data-testid={`button-current-challenge-${challenge.toLowerCase().replace(/\s+/g, '-')}`}
                            >
                              {challenge}
                              {isSelected && (
                                <X className="ml-1 h-3 w-3" data-testid={`icon-remove-current-challenge-${challenge.toLowerCase().replace(/\s+/g, '-')}`} />
                              )}
                            </Button>
                          );
                        })}
                      </div>
                    </FormControl>
                    <FormDescription data-testid="description-current-challenges">
                      Selected: {field.value.length} challenges (minimum 1 required)
                    </FormDescription>
                    <FormMessage data-testid="error-current-challenges" />
                  </FormItem>
                )}
              />

              {/* Business Goals */}
              <FormField
                control={form.control}
                name="businessGoals"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-base font-medium">
                      Business Goals <span className="text-red-500">*</span>
                    </FormLabel>
                    <FormControl>
                      <div className="flex flex-wrap gap-2">
                        {SAMPLE_BUSINESS_GOALS.map((goal) => {
                          const isSelected = field.value.includes(goal);
                          return (
                            <Button
                              key={goal}
                              type="button"
                              variant={isSelected ? "default" : "outline"}
                              size="sm"
                              className="h-auto py-2 px-3 text-sm"
                              disabled={readOnly || isLoading}
                              onClick={() => handleArrayFieldToggle('businessGoals', goal)}
                              data-testid={`button-business-goal-${goal.toLowerCase().replace(/\s+/g, '-')}`}
                            >
                              {goal}
                              {isSelected && (
                                <X className="ml-1 h-3 w-3" data-testid={`icon-remove-business-goal-${goal.toLowerCase().replace(/\s+/g, '-')}`} />
                              )}
                            </Button>
                          );
                        })}
                      </div>
                    </FormControl>
                    <FormDescription data-testid="description-business-goals">
                      Selected: {field.value.length} goals (minimum 1 required)
                    </FormDescription>
                    <FormMessage data-testid="error-business-goals" />
                  </FormItem>
                )}
              />

              {/* Success Metrics */}
              <FormField
                control={form.control}
                name="successMetrics"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center space-x-2 text-base font-medium">
                      <BarChart3 className="h-4 w-4" data-testid="icon-success-metrics" />
                      <span>Success Metrics <span className="text-red-500">*</span></span>
                    </FormLabel>
                    <FormControl>
                      <div className="flex flex-wrap gap-2">
                        {SAMPLE_SUCCESS_METRICS.map((metric) => {
                          const isSelected = field.value.includes(metric);
                          return (
                            <Button
                              key={metric}
                              type="button"
                              variant={isSelected ? "default" : "outline"}
                              size="sm"
                              className="h-auto py-2 px-3 text-sm"
                              disabled={readOnly || isLoading}
                              onClick={() => handleArrayFieldToggle('successMetrics', metric)}
                              data-testid={`button-success-metric-${metric.toLowerCase().replace(/\s+/g, '-')}`}
                            >
                              {metric}
                              {isSelected && (
                                <X className="ml-1 h-3 w-3" data-testid={`icon-remove-success-metric-${metric.toLowerCase().replace(/\s+/g, '-')}`} />
                              )}
                            </Button>
                          );
                        })}
                      </div>
                    </FormControl>
                    <FormDescription data-testid="description-success-metrics">
                      Selected: {field.value.length} metrics (minimum 1 required)
                    </FormDescription>
                    <FormMessage data-testid="error-success-metrics" />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {/* Tools & Values Card */}
          <Card className="shadow-md" data-testid="card-tools-values">
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center space-x-2 text-xl">
                <Heart className="h-5 w-5 text-primary" data-testid="icon-tools-values" />
                <span>Tools & Values</span>
              </CardTitle>
              <CardDescription>
                Your company values and current software tools
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Core Company Values */}
              <FormField
                control={form.control}
                name="coreCompanyValues"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="text-base font-medium">
                      Core Company Values <span className="text-red-500">*</span>
                    </FormLabel>
                    <FormControl>
                      <div className="flex flex-wrap gap-2">
                        {SAMPLE_COMPANY_VALUES.map((value) => {
                          const isSelected = field.value.includes(value);
                          return (
                            <Button
                              key={value}
                              type="button"
                              variant={isSelected ? "default" : "outline"}
                              size="sm"
                              className="h-auto py-2 px-3 text-sm"
                              disabled={readOnly || isLoading}
                              onClick={() => handleArrayFieldToggle('coreCompanyValues', value)}
                              data-testid={`button-company-value-${value.toLowerCase().replace(/\s+/g, '-')}`}
                            >
                              {value}
                              {isSelected && (
                                <X className="ml-1 h-3 w-3" data-testid={`icon-remove-company-value-${value.toLowerCase().replace(/\s+/g, '-')}`} />
                              )}
                            </Button>
                          );
                        })}
                      </div>
                    </FormControl>
                    <FormDescription data-testid="description-company-values">
                      Selected: {field.value.length} values (minimum 1 required)
                    </FormDescription>
                    <FormMessage data-testid="error-core-company-values" />
                  </FormItem>
                )}
              />

              {/* Current Software Tools */}
              <FormField
                control={form.control}
                name="currentSoftwareTools"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center space-x-2 text-base font-medium">
                      <Settings className="h-4 w-4" data-testid="icon-software-tools" />
                      <span>Current Software Tools</span>
                    </FormLabel>
                    <FormControl>
                      <div className="flex flex-wrap gap-2">
                        {SAMPLE_SOFTWARE_TOOLS.map((tool) => {
                          const isSelected = field.value.includes(tool);
                          return (
                            <Button
                              key={tool}
                              type="button"
                              variant={isSelected ? "default" : "outline"}
                              size="sm"
                              className="h-auto py-2 px-3 text-sm"
                              disabled={readOnly || isLoading}
                              onClick={() => handleArrayFieldToggle('currentSoftwareTools', tool)}
                              data-testid={`button-software-tool-${tool.toLowerCase().replace(/\s+/g, '-')}`}
                            >
                              {tool}
                              {isSelected && (
                                <X className="ml-1 h-3 w-3" data-testid={`icon-remove-software-tool-${tool.toLowerCase().replace(/\s+/g, '-')}`} />
                              )}
                            </Button>
                          );
                        })}
                      </div>
                    </FormControl>
                    <FormDescription data-testid="description-software-tools">
                      Selected: {field.value.length} tools (optional)
                    </FormDescription>
                    <FormMessage data-testid="error-current-software-tools" />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {/* Social Media Presence Card */}
          <Card className="shadow-md" data-testid="card-social-presence">
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center space-x-2 text-xl">
                <Share2 className="h-5 w-5 text-primary" data-testid="icon-social-presence" />
                <span>Social Media Presence</span>
              </CardTitle>
              <CardDescription>
                Where can customers find you online? (Optional)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Available Platforms */}
              <div>
                <FormLabel className="text-sm font-medium mb-3 block" data-testid="label-add-social-platform">
                  Add Social Platform:
                </FormLabel>
                <div className="flex flex-wrap gap-2">
                  {SOCIAL_PLATFORMS
                    .filter(platform => !fields.some(field => field.platform === platform))
                    .map((platform) => (
                    <Button
                      key={platform}
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => addSocialPage(platform)}
                      disabled={isLoading || readOnly}
                      data-testid={`button-add-social-${platform.toLowerCase().replace(/\s+/g, '-')}`}
                    >
                      <Plus className="mr-1 h-3 w-3" data-testid={`icon-add-social-${platform.toLowerCase().replace(/\s+/g, '-')}`} />
                      {platform}
                    </Button>
                  ))}
                </div>
              </div>
              
              {/* Added Social Pages */}
              {fields.length > 0 && (
                <div className="space-y-4">
                  <Separator />
                  <FormLabel className="text-sm font-medium" data-testid="label-social-pages">
                    Your Social Pages:
                  </FormLabel>
                  {fields.map((field, index) => (
                    <div 
                      key={field.id}
                      className="grid grid-cols-1 md:grid-cols-3 gap-3 p-4 border rounded-lg bg-muted/30"
                      data-testid={`social-page-${index}`}
                    >
                      <div>
                        <FormLabel className="text-xs text-muted-foreground mb-1 block" data-testid={`text-platform-${index}`}>
                          Platform
                        </FormLabel>
                        <p className="font-medium" data-testid={`text-platform-name-${index}`}>
                          {field.platform}
                        </p>
                      </div>
                      <FormField
                        control={form.control}
                        name={`socialPages.${index}.url`}
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel className="text-xs text-muted-foreground">URL</FormLabel>
                            <FormControl>
                              <Input
                                placeholder="https://..."
                                disabled={isLoading || readOnly}
                                data-testid={`input-social-url-${index}`}
                                {...field}
                              />
                            </FormControl>
                            <FormMessage data-testid={`error-social-url-${index}`} />
                          </FormItem>
                        )}
                      />
                      <div className="flex items-end space-x-2">
                        <FormField
                          control={form.control}
                          name={`socialPages.${index}.handle`}
                          render={({ field }) => (
                            <FormItem className="flex-1">
                              <FormLabel className="text-xs text-muted-foreground">Handle</FormLabel>
                              <FormControl>
                                <Input
                                  placeholder="@yourbusiness"
                                  disabled={isLoading || readOnly}
                                  data-testid={`input-social-handle-${index}`}
                                  {...field}
                                />
                              </FormControl>
                              <FormMessage data-testid={`error-social-handle-${index}`} />
                            </FormItem>
                          )}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => remove(index)}
                          disabled={isLoading || readOnly}
                          data-testid={`button-remove-social-${index}`}
                        >
                          <X className="h-3 w-3" data-testid={`icon-remove-social-${index}`} />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Progress Summary Card */}
          {showValidation && (
            <Card className="shadow-md border-2 border-primary/20" data-testid="card-progress-summary">
              <CardHeader className="pb-4">
                <CardTitle className="flex items-center space-x-2 text-xl">
                  <CheckCircle2 className="h-5 w-5 text-primary" data-testid="icon-progress-summary" />
                  <span>Business Core Summary</span>
                </CardTitle>
                <CardDescription>
                  Review your business core information completion status
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Completion Progress</span>
                  <Badge variant={completionPercentage >= 80 ? 'default' : 'secondary'} data-testid="badge-completion-progress">
                    {completionPercentage}%
                  </Badge>
                </div>
                <div className="w-full bg-muted rounded-full h-2">
                  <div 
                    className="bg-primary h-2 rounded-full transition-all duration-300"
                    style={{ width: `${completionPercentage}%` }}
                    data-testid="progress-bar"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="font-medium text-muted-foreground">Required Fields</p>
                    <p data-testid="text-required-completion">
                      {completedRequired} of {totalRequired} completed
                    </p>
                  </div>
                  <div>
                    <p className="font-medium text-muted-foreground">Optional Fields</p>
                    <p data-testid="text-optional-completion">
                      {completedOptional} of {totalOptional} completed
                    </p>
                  </div>
                </div>
                <Separator />
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium">Ready to Continue</span>
                  <Badge 
                    variant={isReadyToContinue ? 'default' : 'secondary'}
                    data-testid="badge-ready-status"
                  >
                    {isLoading && <Loader2 className="w-3 h-3 mr-1 animate-spin" />}
                    {!isLoading && isReadyToContinue && <CheckCircle2 className="w-3 h-3 mr-1" />}
                    {!isLoading && !isReadyToContinue && <AlertCircle className="w-3 h-3 mr-1" />}
                    <span>{isReadyToContinue ? 'Ready' : 'Incomplete'}</span>
                  </Badge>
                </div>
              </CardContent>
            </Card>
          )}
        </form>
      </Form>
    </div>
  );
}

// =============================================================================
// EXPORT DEFAULT
// =============================================================================

export default BusinessCoreStepV2;