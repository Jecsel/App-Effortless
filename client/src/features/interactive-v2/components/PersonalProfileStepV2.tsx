/**
 * Personal Profile Step V2 Component
 * 
 * Step 1: Personal Profile component for Interactive V2 workflow.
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
import { useForm } from 'react-hook-form';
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
  User, 
  Mail, 
  Phone, 
  Calendar, 
  Heart, 
  Smile, 
  Monitor, 
  Book,
  Plus,
  X,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Save
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { 
  PersonalProfileV2, 
  PersonalProfileSchemaV2,
  TECH_COMFORT_LEVELS,
  DEFAULT_PERSONAL_PROFILE_V2 
} from '@shared/types/interactiveV2';

// =============================================================================
// COMPONENT INTERFACES
// =============================================================================

interface PersonalProfileStepV2Props {
  data: PersonalProfileV2;
  onUpdate: (data: PersonalProfileV2) => void;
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

const SAMPLE_PASSIONS = [
  'Business Growth', 'Technology', 'Team Building', 'Innovation', 
  'Customer Service', 'Quality Craftsmanship', 'Problem Solving', 
  'Continuous Learning', 'Community Impact', 'Sustainability',
  'Leadership Development', 'Process Improvement'
];

const SAMPLE_PERSONALITY_TRAITS = [
  'Analytical', 'Creative', 'Detail-oriented', 'Leadership', 
  'Collaborative', 'Adaptable', 'Results-driven', 'Empathetic',
  'Strategic', 'Patient', 'Decisive', 'Innovative'
];

const SAMPLE_FREE_TIME_ACTIVITIES = [
  'Reading', 'Exercise', 'Family Time', 'Networking Events', 
  'Travel', 'Cooking', 'Gardening', 'Music', 'Sports', 'Photography',
  'Writing', 'Learning', 'Mentoring', 'Volunteering', 'Arts & Crafts'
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

export function PersonalProfileStepV2({
  data,
  onUpdate,
  isLoading = false,
  className,
  readOnly = false,
  showValidation = true,
  autoSave = true,
  workflowId,
}: PersonalProfileStepV2Props) {
  // Initialize form with zodResolver and V2 schema
  const form = useForm<PersonalProfileV2>({
    resolver: zodResolver(PersonalProfileSchemaV2),
    defaultValues: {
      ...DEFAULT_PERSONAL_PROFILE_V2,
      ...data,
    },
    mode: 'onChange',
  });

  // Debounced update function to prevent high-frequency API calls
  const debouncedUpdate = useDebounce((newData: PersonalProfileV2) => {
    onUpdate(newData);
  }, 500); // 500ms debounce for optimal UX

  // Manual save handler for when autoSave is disabled
  const handleManualSave = useCallback(() => {
    const currentData = form.getValues();
    onUpdate(currentData as PersonalProfileV2);
  }, [form, onUpdate]);

  // Track previous data to detect actual changes without JSON.stringify
  const prevDataRef = useRef<PersonalProfileV2>(data);
  
  // Watch for form changes with proper debouncing and change detection
  useEffect(() => {
    if (readOnly) return;

    const subscription = form.watch((values) => {
      const currentData = form.getValues() as PersonalProfileV2;
      
      // Use shallow comparison instead of JSON.stringify for better performance
      const hasChanged = Object.keys(currentData).some(key => {
        const typedKey = key as keyof PersonalProfileV2;
        const current = currentData[typedKey];
        const previous = prevDataRef.current[typedKey];
        
        if (Array.isArray(current) && Array.isArray(previous)) {
          return current.length !== previous.length || 
                 current.some((item, index) => item !== previous[index]);
        }
        return current !== previous;
      });
      
      if (hasChanged) {
        prevDataRef.current = currentData;
        
        if (autoSave) {
          debouncedUpdate(currentData);
        }
        // If autoSave is false, user needs to manually save
      }
    });

    return () => subscription.unsubscribe();
  }, [form, autoSave, debouncedUpdate, readOnly]);

  // Update form when external data changes (avoid infinite loops)
  useEffect(() => {
    const currentFormData = form.getValues();
    const hasExternalChange = Object.keys(data).some(key => {
      const typedKey = key as keyof PersonalProfileV2;
      const formValue = currentFormData[typedKey];
      const dataValue = data[typedKey];
      
      if (Array.isArray(formValue) && Array.isArray(dataValue)) {
        return formValue.length !== dataValue.length || 
               formValue.some((item, index) => item !== dataValue[index]);
      }
      return formValue !== dataValue;
    });
    
    if (hasExternalChange) {
      form.reset({ ...DEFAULT_PERSONAL_PROFILE_V2, ...data });
      prevDataRef.current = data;
    }
  }, [data, form]);

  // Helper to handle array field toggles (V1 UI pattern)
  const handleArrayFieldToggle = (field: keyof PersonalProfileV2, item: string) => {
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

  // Form validation state - tie to actual Zod validation
  const formErrors = form.formState.errors;
  const hasErrors = Object.keys(formErrors).length > 0;
  const formIsValid = form.formState.isValid;
  const isDirty = form.formState.isDirty;
  
  // Calculate actual completion based on Zod schema requirements
  const watchedValues = form.watch();
  
  // Schema requires: fullName, email, passions (min 1), personality (min 1), techComfortLevel
  const requiredFieldsCompletion = [
    !!watchedValues.fullName?.trim(),
    !!watchedValues.email?.trim(),
    watchedValues.passions?.length > 0,
    watchedValues.personality?.length > 0,
    !!watchedValues.techComfortLevel
  ];
  
  const optionalFieldsCompletion = [
    !!watchedValues.mobile?.trim(),
    !!watchedValues.birthday?.trim(),
    watchedValues.freeTimeActivities?.length > 0,
    !!watchedValues.currentReading?.trim()
  ];
  
  const completedRequired = requiredFieldsCompletion.filter(Boolean).length;
  const completedOptional = optionalFieldsCompletion.filter(Boolean).length;
  const totalRequired = requiredFieldsCompletion.length;
  const totalOptional = optionalFieldsCompletion.length;
  
  // Completion percentage: Required fields worth 70%, optional 30%
  const requiredWeight = 0.7;
  const optionalWeight = 0.3;
  const completionPercentage = Math.round(
    (completedRequired / totalRequired) * requiredWeight * 100 +
    (completedOptional / totalOptional) * optionalWeight * 100
  );
  
  // Ready to continue is based on actual form validation, not manual checks
  const isReadyToContinue = formIsValid && completedRequired === totalRequired;

  return (
    <div 
      className={cn('space-y-8 max-w-4xl mx-auto', className)}
      data-testid="personal-profile-step-v2"
    >
      {/* Header Section - V1 UI Recreation */}
      <div className="text-center space-y-4" data-testid="section-header">
        <div className="flex justify-center mb-6">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 border-2 border-primary/20">
            <User className="h-8 w-8 text-primary" data-testid="icon-header-user" />
          </div>
        </div>
        <div className="space-y-2">
          <h1 className="text-3xl font-bold text-foreground" data-testid="title-personal-profile">
            Personal Profile
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto" data-testid="subtitle-personal-profile">
            Tell us about yourself to create a personalized business analysis experience tailored to your unique profile and goals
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
          </div>
        )}
      </div>

      {/* Form Content */}
      <Form {...form}>
        <form className="space-y-8" data-testid="form-personal-profile">
          
          {/* Essential Information Card */}
          <Card className="shadow-md" data-testid="card-essential-info">
            <CardHeader className="pb-4">
              <CardTitle className="flex items-center space-x-2 text-xl">
                <User className="h-5 w-5 text-primary" data-testid="icon-essential-info" />
                <span>Essential Information</span>
                <Badge variant="secondary" className="ml-auto">Required</Badge>
              </CardTitle>
              <CardDescription>
                Core details we need to personalize your experience
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Full Name - Required */}
                <FormField
                  control={form.control}
                  name="fullName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center space-x-2 text-base font-medium">
                        <User className="h-4 w-4" data-testid="icon-full-name" />
                        <span>Full Name</span>
                        <span className="text-red-500">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Enter your full name"
                          disabled={isLoading || readOnly}
                          className="h-11"
                          data-testid="input-full-name"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage data-testid="error-full-name" />
                    </FormItem>
                  )}
                />
                
                {/* Email Address - Required */}
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center space-x-2 text-base font-medium">
                        <Mail className="h-4 w-4" data-testid="icon-email" />
                        <span>Email Address</span>
                        <span className="text-red-500">*</span>
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          placeholder="your.email@example.com"
                          disabled={isLoading || readOnly}
                          className="h-11"
                          data-testid="input-email"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage data-testid="error-email" />
                    </FormItem>
                  )}
                />
                
                {/* Mobile Number - Optional */}
                <FormField
                  control={form.control}
                  name="mobile"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center space-x-2 text-base font-medium">
                        <Phone className="h-4 w-4" data-testid="icon-mobile" />
                        <span>Mobile Number</span>
                        <Badge variant="outline" className="ml-auto text-xs">Optional</Badge>
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder="+61 4XX XXX XXX"
                          disabled={isLoading || readOnly}
                          className="h-11"
                          data-testid="input-mobile"
                          {...field}
                        />
                      </FormControl>
                      <FormDescription className="text-xs">
                        Australian mobile format preferred
                      </FormDescription>
                      <FormMessage data-testid="error-mobile" />
                    </FormItem>
                  )}
                />
                
                {/* Birthday - Optional */}
                <FormField
                  control={form.control}
                  name="birthday"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center space-x-2 text-base font-medium">
                        <Calendar className="h-4 w-4" data-testid="icon-birthday" />
                        <span>Birthday</span>
                        <Badge variant="outline" className="ml-auto text-xs">Optional</Badge>
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="date"
                          disabled={isLoading || readOnly}
                          className="h-11"
                          data-testid="input-birthday"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage data-testid="error-birthday" />
                    </FormItem>
                  )}
                />
              </div>
            </CardContent>
          </Card>

          {/* Passions & Interests Card - V1 UI Recreation */}
          <FormField
            control={form.control}
            name="passions"
            render={({ field }) => (
              <Card className="shadow-md" data-testid="card-passions">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2 text-xl">
                    <Heart className="h-5 w-5 text-rose-500" data-testid="icon-passions" />
                    <span>Passions & Interests</span>
                    <Badge variant="outline" className="ml-auto">
                      {field.value.length} selected
                    </Badge>
                  </CardTitle>
                  <CardDescription className="text-base">
                    What drives and motivates you in business and life? Select all that resonate with you.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormItem>
                    <FormControl>
                      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                        {SAMPLE_PASSIONS.map((passion) => {
                          const isSelected = field.value.includes(passion);
                          return (
                            <Button
                              key={passion}
                              type="button"
                              variant={isSelected ? "default" : "outline"}
                              size="sm"
                              className={cn(
                                "h-auto p-3 text-sm font-medium transition-all",
                                isSelected && "shadow-md"
                              )}
                              disabled={readOnly || isLoading}
                              onClick={() => handleArrayFieldToggle('passions', passion)}
                              data-testid={`button-passion-${passion.toLowerCase().replace(/\s+/g, '-').replace(/&/g, 'and')}`}
                            >
                              <div className="flex items-center justify-between w-full">
                                <span>{passion}</span>
                                {isSelected && (
                                  <X className="ml-2 h-3 w-3 opacity-70" 
                                     data-testid={`icon-remove-passion-${passion.toLowerCase().replace(/\s+/g, '-').replace(/&/g, 'and')}`} />
                                )}
                              </div>
                            </Button>
                          );
                        })}
                      </div>
                    </FormControl>
                    <FormDescription className="flex items-center space-x-2" data-testid="description-passions">
                      <span>Selected {field.value.length} of {SAMPLE_PASSIONS.length} passions</span>
                      {field.value.length >= 3 && (
                        <CheckCircle2 className="h-4 w-4 text-green-500" data-testid="icon-passions-complete" />
                      )}
                    </FormDescription>
                    <FormMessage data-testid="error-passions" />
                  </FormItem>
                </CardContent>
              </Card>
            )}
          />

          {/* Personality Traits Card - V1 UI Recreation */}
          <FormField
            control={form.control}
            name="personality"
            render={({ field }) => (
              <Card className="shadow-md" data-testid="card-personality">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2 text-xl">
                    <Smile className="h-5 w-5 text-blue-500" data-testid="icon-personality" />
                    <span>Personality Traits</span>
                    <Badge variant="outline" className="ml-auto">
                      {field.value.length} selected
                    </Badge>
                  </CardTitle>
                  <CardDescription className="text-base">
                    How would you describe your working style and personality? Choose traits that best represent you.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormItem>
                    <FormControl>
                      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                        {SAMPLE_PERSONALITY_TRAITS.map((trait) => {
                          const isSelected = field.value.includes(trait);
                          return (
                            <Button
                              key={trait}
                              type="button"
                              variant={isSelected ? "default" : "outline"}
                              size="sm"
                              className={cn(
                                "h-auto p-3 text-sm font-medium transition-all",
                                isSelected && "shadow-md"
                              )}
                              disabled={readOnly || isLoading}
                              onClick={() => handleArrayFieldToggle('personality', trait)}
                              data-testid={`button-personality-${trait.toLowerCase().replace(/\s+/g, '-')}`}
                            >
                              <div className="flex items-center justify-between w-full">
                                <span>{trait}</span>
                                {isSelected && (
                                  <X className="ml-2 h-3 w-3 opacity-70" 
                                     data-testid={`icon-remove-personality-${trait.toLowerCase().replace(/\s+/g, '-')}`} />
                                )}
                              </div>
                            </Button>
                          );
                        })}
                      </div>
                    </FormControl>
                    <FormDescription className="flex items-center space-x-2" data-testid="description-personality">
                      <span>Selected {field.value.length} of {SAMPLE_PERSONALITY_TRAITS.length} traits</span>
                      {field.value.length >= 3 && (
                        <CheckCircle2 className="h-4 w-4 text-green-500" data-testid="icon-personality-complete" />
                      )}
                    </FormDescription>
                    <FormMessage data-testid="error-personality" />
                  </FormItem>
                </CardContent>
              </Card>
            )}
          />

          {/* Technology Comfort Level Card */}
          <FormField
            control={form.control}
            name="techComfortLevel"
            render={({ field }) => (
              <Card className="shadow-md" data-testid="card-tech-comfort">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2 text-xl">
                    <Monitor className="h-5 w-5 text-green-600" data-testid="icon-tech-comfort" />
                    <span>Technology Comfort Level</span>
                    {field.value && (
                      <Badge variant="default" className="ml-auto capitalize">
                        {field.value}
                      </Badge>
                    )}
                  </CardTitle>
                  <CardDescription className="text-base">
                    How comfortable are you with technology and digital tools? This helps us tailor recommendations.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormItem>
                    <FormControl>
                      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                        {TECH_COMFORT_LEVELS.map((level) => (
                          <Button
                            key={level}
                            type="button"
                            variant={field.value === level ? "default" : "outline"}
                            size="lg"
                            className={cn(
                              "h-auto p-4 text-sm font-medium capitalize transition-all",
                              field.value === level && "shadow-md ring-2 ring-primary/20"
                            )}
                            disabled={readOnly || isLoading}
                            onClick={() => form.setValue('techComfortLevel', level, { 
                              shouldValidate: true,
                              shouldDirty: true,
                              shouldTouch: true
                            })}
                            data-testid={`button-tech-level-${level}`}
                          >
                            {level}
                          </Button>
                        ))}
                      </div>
                    </FormControl>
                    <FormDescription data-testid="description-tech-comfort">
                      {field.value ? `You selected: ${field.value}` : 'Please select your comfort level'}
                    </FormDescription>
                    <FormMessage data-testid="error-tech-comfort" />
                  </FormItem>
                </CardContent>
              </Card>
            )}
          />

          {/* Free Time Activities Card */}
          <FormField
            control={form.control}
            name="freeTimeActivities"
            render={({ field }) => (
              <Card className="shadow-md" data-testid="card-free-time">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2 text-xl">
                    <Plus className="h-5 w-5 text-purple-500" data-testid="icon-free-time" />
                    <span>Free Time Activities</span>
                    <Badge variant="outline" className="ml-auto">
                      {field.value.length} selected
                    </Badge>
                  </CardTitle>
                  <CardDescription className="text-base">
                    What do you enjoy doing in your spare time? This helps us understand your interests and lifestyle.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormItem>
                    <FormControl>
                      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
                        {SAMPLE_FREE_TIME_ACTIVITIES.map((activity) => {
                          const isSelected = field.value.includes(activity);
                          return (
                            <Button
                              key={activity}
                              type="button"
                              variant={isSelected ? "default" : "outline"}
                              size="sm"
                              className={cn(
                                "h-auto p-3 text-xs font-medium transition-all",
                                isSelected && "shadow-md"
                              )}
                              disabled={readOnly || isLoading}
                              onClick={() => handleArrayFieldToggle('freeTimeActivities', activity)}
                              data-testid={`button-activity-${activity.toLowerCase().replace(/\s+/g, '-').replace(/&/g, 'and')}`}
                            >
                              <div className="flex items-center justify-between w-full">
                                <span>{activity}</span>
                                {isSelected && (
                                  <X className="ml-1 h-3 w-3 opacity-70" 
                                     data-testid={`icon-remove-activity-${activity.toLowerCase().replace(/\s+/g, '-').replace(/&/g, 'and')}`} />
                                )}
                              </div>
                            </Button>
                          );
                        })}
                      </div>
                    </FormControl>
                    <FormDescription data-testid="description-free-time">
                      Selected {field.value.length} activities that you enjoy
                    </FormDescription>
                    <FormMessage data-testid="error-free-time" />
                  </FormItem>
                </CardContent>
              </Card>
            )}
          />

          {/* Current Reading Card */}
          <FormField
            control={form.control}
            name="currentReading"
            render={({ field }) => (
              <Card className="shadow-md" data-testid="card-current-reading">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2 text-xl">
                    <Book className="h-5 w-5 text-amber-600" data-testid="icon-current-reading" />
                    <span>Current Reading & Learning</span>
                    <Badge variant="outline" className="ml-auto">Optional</Badge>
                  </CardTitle>
                  <CardDescription className="text-base">
                    What books, articles, podcasts, or resources are you currently learning from? Share anything that's inspiring your growth.
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <FormItem>
                    <FormControl>
                      <Textarea
                        placeholder="Tell us about what you're currently reading, listening to, or learning from... (e.g., business books, industry publications, podcasts, online courses)"
                        disabled={isLoading || readOnly}
                        rows={4}
                        className="resize-none"
                        data-testid="textarea-current-reading"
                        {...field}
                      />
                    </FormControl>
                    <FormDescription data-testid="description-current-reading">
                      {field.value ? `${field.value.length} characters` : 'Share your current learning journey'}
                    </FormDescription>
                    <FormMessage data-testid="error-current-reading" />
                  </FormItem>
                </CardContent>
              </Card>
            )}
          />

          {/* Completion Summary Card - V2 Progress Tracking */}
          {showValidation && (
            <Card className={cn(
              "border-2 transition-all",
              formIsValid ? "border-green-200 bg-green-50/50" : "border-amber-200 bg-amber-50/50"
            )} data-testid="card-completion-summary">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div className="space-y-2">
                    <div className="flex items-center space-x-2">
                      {formIsValid ? (
                        <CheckCircle2 className="h-5 w-5 text-green-600" data-testid="icon-summary-complete" />
                      ) : (
                        <AlertCircle className="h-5 w-5 text-amber-600" data-testid="icon-summary-incomplete" />
                      )}
                      <p className="font-semibold text-base" data-testid="text-summary-title">
                        Profile Status
                      </p>
                    </div>
                    <p className="text-sm text-muted-foreground" data-testid="text-summary-description">
                      {formIsValid 
                        ? "Your profile is complete and ready for the next step!" 
                        : "Please complete the required fields to continue"}
                    </p>
                    <div className="flex items-center space-x-4 text-xs text-muted-foreground">
                      <span data-testid="text-completion-score">
                        {completedRequired}/{totalRequired} required fields completed
                      </span>
                      <span data-testid="text-completion-percentage">
                        {completionPercentage}% complete
                      </span>
                    </div>
                  </div>
                  <Badge 
                    variant={isReadyToContinue ? 'default' : 'secondary'}
                    className="text-base px-4 py-2"
                    data-testid="badge-completion-status"
                  >
                    {isReadyToContinue ? 'Ready to Continue' : 'In Progress'}
                  </Badge>
                </div>
                
                {/* Manual Save Button - shown when autoSave is disabled */}
                {!autoSave && isDirty && (
                  <div className="mt-4 pt-4 border-t text-center">
                    <Button 
                      onClick={handleManualSave}
                      disabled={isLoading}
                      size="lg"
                      className="min-w-32"
                      data-testid="button-manual-save"
                    >
                      {isLoading ? (
                        <>
                          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                          Saving...
                        </>
                      ) : (
                        <>
                          <Save className="mr-2 h-4 w-4" />
                          Save Profile
                        </>
                      )}
                    </Button>
                    <p className="text-xs text-muted-foreground mt-2">
                      Auto-save is disabled. Click to save your changes.
                    </p>
                  </div>
                )}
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

export default PersonalProfileStepV2;