/**
 * Step 1: Personal Profile V2 Component
 * 
 * Refactored to use shadcn Form + react-hook-form with zodResolver validation.
 * Follows project architectural patterns for form management and validation.
 * Completely independent from V1 personal profile components.
 */

import { useEffect } from 'react';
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
  CheckCircle2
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

interface Step1PersonalProfileV2Props {
  data: PersonalProfileV2;
  onUpdate: (data: PersonalProfileV2) => void;
  isLoading?: boolean;
  className?: string;
  readOnly?: boolean;
  showValidation?: boolean;
}

// =============================================================================
// SAMPLE DATA FOR SELECTION
// =============================================================================

const SAMPLE_PASSIONS = [
  'Business Growth', 'Technology', 'Team Building', 'Innovation', 
  'Customer Service', 'Quality Craftsmanship', 'Problem Solving', 
  'Continuous Learning', 'Community Impact', 'Sustainability'
];

const SAMPLE_PERSONALITY_TRAITS = [
  'Analytical', 'Creative', 'Detail-oriented', 'Leadership', 
  'Collaborative', 'Adaptable', 'Results-driven', 'Empathetic'
];

const SAMPLE_FREE_TIME_ACTIVITIES = [
  'Reading', 'Exercise', 'Family Time', 'Networking Events', 
  'Travel', 'Cooking', 'Gardening', 'Music', 'Sports', 'Photography'
];

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export function Step1PersonalProfileV2({
  data,
  onUpdate,
  isLoading = false,
  className,
  readOnly = false,
  showValidation = true,
}: Step1PersonalProfileV2Props) {
  // Initialize form with zodResolver and default values
  const form = useForm<PersonalProfileV2>({
    resolver: zodResolver(PersonalProfileSchemaV2),
    defaultValues: {
      ...DEFAULT_PERSONAL_PROFILE_V2,
      ...data,
    },
    mode: 'onChange',
  });

  // Watch for form changes and propagate to parent
  useEffect(() => {
    const subscription = form.watch((values) => {
      // Only update if values have actually changed
      const currentData = form.getValues();
      if (JSON.stringify(currentData) !== JSON.stringify(data)) {
        onUpdate(currentData as PersonalProfileV2);
      }
    });
    return () => subscription.unsubscribe();
  }, [form, data, onUpdate]);

  // Update form when external data changes
  useEffect(() => {
    if (JSON.stringify(data) !== JSON.stringify(form.getValues())) {
      form.reset({ ...DEFAULT_PERSONAL_PROFILE_V2, ...data });
    }
  }, [data, form]);

  // Helper to handle array field toggles
  const handleArrayFieldToggle = (field: keyof PersonalProfileV2, item: string) => {
    if (readOnly) return;
    
    const currentArray = form.getValues(field) as string[];
    const updatedArray = currentArray.includes(item)
      ? currentArray.filter(i => i !== item)
      : [...currentArray, item];
    
    form.setValue(field, updatedArray, { shouldValidate: true, shouldDirty: true });
  };

  // Calculate form completion
  const watchedValues = form.watch();
  const requiredFieldsCompleted = watchedValues.fullName && watchedValues.email;
  const completionScore = [
    watchedValues.fullName,
    watchedValues.email,
    watchedValues.mobile,
    watchedValues.passions?.length > 0,
    watchedValues.personality?.length > 0,
    watchedValues.techComfortLevel,
  ].filter(Boolean).length;

  return (
    <div 
      className={cn('space-y-6', className)}
      data-testid="step1-personal-profile-v2"
    >
      {/* Header */}
      <div className="text-center" data-testid="section-header">
        <div className="flex justify-center mb-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <User className="h-6 w-6 text-primary" data-testid="icon-header" />
          </div>
        </div>
        <h2 className="text-2xl font-bold" data-testid="title-step1">
          Personal Profile
        </h2>
        <p className="text-muted-foreground" data-testid="description-step1">
          Tell us about yourself to personalize your business analysis experience
        </p>
      </div>

      <Form {...form}>
        <form className="space-y-6">
          {/* Basic Information */}
          <Card data-testid="card-basic-info">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <User className="h-5 w-5" data-testid="icon-basic-info" />
                <span>Basic Information</span>
              </CardTitle>
              <CardDescription>
                Your core personal details
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Full Name */}
                <FormField
                  control={form.control}
                  name="fullName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center space-x-1">
                        <User className="h-4 w-4" data-testid="icon-full-name" />
                        <span>Full Name *</span>
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Enter your full name"
                          disabled={isLoading || readOnly}
                          data-testid="input-full-name"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage data-testid="error-full-name" />
                    </FormItem>
                  )}
                />
                
                {/* Email Address */}
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center space-x-1">
                        <Mail className="h-4 w-4" data-testid="icon-email" />
                        <span>Email Address *</span>
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          placeholder="Enter your email"
                          disabled={isLoading || readOnly}
                          data-testid="input-email"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage data-testid="error-email" />
                    </FormItem>
                  )}
                />
                
                {/* Mobile Number */}
                <FormField
                  control={form.control}
                  name="mobile"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center space-x-1">
                        <Phone className="h-4 w-4" data-testid="icon-mobile" />
                        <span>Mobile Number</span>
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder="Enter your mobile number"
                          disabled={isLoading || readOnly}
                          data-testid="input-mobile"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage data-testid="error-mobile" />
                    </FormItem>
                  )}
                />
                
                {/* Birthday */}
                <FormField
                  control={form.control}
                  name="birthday"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="flex items-center space-x-1">
                        <Calendar className="h-4 w-4" data-testid="icon-birthday" />
                        <span>Birthday</span>
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="date"
                          disabled={isLoading || readOnly}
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

          {/* Passions & Interests */}
          <FormField
            control={form.control}
            name="passions"
            render={({ field }) => (
              <Card data-testid="card-passions">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Heart className="h-5 w-5" data-testid="icon-passions" />
                    <span>Passions & Interests</span>
                  </CardTitle>
                  <CardDescription>
                    What drives and motivates you in business and life?
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormItem>
                    <FormControl>
                      <div className="flex flex-wrap gap-2">
                        {SAMPLE_PASSIONS.map((passion) => {
                          const isSelected = field.value.includes(passion);
                          return (
                            <Button
                              key={passion}
                              type="button"
                              variant={isSelected ? "default" : "outline"}
                              size="sm"
                              className="h-auto p-2 text-xs"
                              disabled={readOnly}
                              onClick={() => handleArrayFieldToggle('passions', passion)}
                              data-testid={`button-passion-${passion.toLowerCase().replace(/\s+/g, '-')}`}
                            >
                              {passion}
                              {isSelected && (
                                <X className="ml-1 h-3 w-3" data-testid={`icon-remove-passion-${passion.toLowerCase().replace(/\s+/g, '-')}`} />
                              )}
                            </Button>
                          );
                        })}
                      </div>
                    </FormControl>
                    <FormDescription data-testid="description-passions">
                      Selected: {field.value.length} of {SAMPLE_PASSIONS.length}
                    </FormDescription>
                    <FormMessage data-testid="error-passions" />
                  </FormItem>
                </CardContent>
              </Card>
            )}
          />

          {/* Personality Traits */}
          <FormField
            control={form.control}
            name="personality"
            render={({ field }) => (
              <Card data-testid="card-personality">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Smile className="h-5 w-5" data-testid="icon-personality" />
                    <span>Personality Traits</span>
                  </CardTitle>
                  <CardDescription>
                    How would you describe your working style and personality?
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormItem>
                    <FormControl>
                      <div className="flex flex-wrap gap-2">
                        {SAMPLE_PERSONALITY_TRAITS.map((trait) => {
                          const isSelected = field.value.includes(trait);
                          return (
                            <Button
                              key={trait}
                              type="button"
                              variant={isSelected ? "default" : "outline"}
                              size="sm"
                              className="h-auto p-2 text-xs"
                              disabled={readOnly}
                              onClick={() => handleArrayFieldToggle('personality', trait)}
                              data-testid={`button-personality-${trait.toLowerCase().replace(/\s+/g, '-')}`}
                            >
                              {trait}
                              {isSelected && (
                                <X className="ml-1 h-3 w-3" data-testid={`icon-remove-personality-${trait.toLowerCase().replace(/\s+/g, '-')}`} />
                              )}
                            </Button>
                          );
                        })}
                      </div>
                    </FormControl>
                    <FormDescription data-testid="description-personality">
                      Selected: {field.value.length} of {SAMPLE_PERSONALITY_TRAITS.length}
                    </FormDescription>
                    <FormMessage data-testid="error-personality" />
                  </FormItem>
                </CardContent>
              </Card>
            )}
          />

          {/* Technology Comfort */}
          <FormField
            control={form.control}
            name="techComfortLevel"
            render={({ field }) => (
              <Card data-testid="card-tech-comfort">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Monitor className="h-5 w-5" data-testid="icon-tech-comfort" />
                    <span>Technology Comfort Level</span>
                  </CardTitle>
                  <CardDescription>
                    How comfortable are you with technology and digital tools?
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormItem>
                    <FormControl>
                      <div className="flex flex-wrap gap-2">
                        {TECH_COMFORT_LEVELS.map((level) => (
                          <Button
                            key={level}
                            type="button"
                            variant={field.value === level ? "default" : "outline"}
                            size="sm"
                            className="h-auto p-2 text-xs capitalize"
                            disabled={readOnly}
                            onClick={() => form.setValue('techComfortLevel', level, { shouldValidate: true })}
                            data-testid={`button-tech-level-${level}`}
                          >
                            {level}
                          </Button>
                        ))}
                      </div>
                    </FormControl>
                    <FormMessage data-testid="error-tech-comfort" />
                  </FormItem>
                </CardContent>
              </Card>
            )}
          />

          {/* Free Time Activities */}
          <FormField
            control={form.control}
            name="freeTimeActivities"
            render={({ field }) => (
              <Card data-testid="card-free-time">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Plus className="h-5 w-5" data-testid="icon-free-time" />
                    <span>Free Time Activities</span>
                  </CardTitle>
                  <CardDescription>
                    What do you enjoy doing in your spare time?
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormItem>
                    <FormControl>
                      <div className="flex flex-wrap gap-2">
                        {SAMPLE_FREE_TIME_ACTIVITIES.map((activity) => {
                          const isSelected = field.value.includes(activity);
                          return (
                            <Button
                              key={activity}
                              type="button"
                              variant={isSelected ? "default" : "outline"}
                              size="sm"
                              className="h-auto p-2 text-xs"
                              disabled={readOnly}
                              onClick={() => handleArrayFieldToggle('freeTimeActivities', activity)}
                              data-testid={`button-activity-${activity.toLowerCase().replace(/\s+/g, '-')}`}
                            >
                              {activity}
                              {isSelected && (
                                <X className="ml-1 h-3 w-3" data-testid={`icon-remove-activity-${activity.toLowerCase().replace(/\s+/g, '-')}`} />
                              )}
                            </Button>
                          );
                        })}
                      </div>
                    </FormControl>
                    <FormDescription data-testid="description-free-time">
                      Selected: {field.value.length} activities
                    </FormDescription>
                    <FormMessage data-testid="error-free-time" />
                  </FormItem>
                </CardContent>
              </Card>
            )}
          />

          {/* Current Reading */}
          <FormField
            control={form.control}
            name="currentReading"
            render={({ field }) => (
              <Card data-testid="card-current-reading">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Book className="h-5 w-5" data-testid="icon-current-reading" />
                    <span>Current Reading</span>
                  </CardTitle>
                  <CardDescription>
                    What books, articles, or resources are you currently reading?
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <FormItem>
                    <FormControl>
                      <Textarea
                        placeholder="Tell us about what you're currently reading or learning from..."
                        disabled={isLoading || readOnly}
                        rows={3}
                        data-testid="textarea-current-reading"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage data-testid="error-current-reading" />
                  </FormItem>
                </CardContent>
              </Card>
            )}
          />

          {/* Validation Summary */}
          {showValidation && (
            <Card className="border-muted" data-testid="card-validation-summary">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium" data-testid="text-completion-title">
                      Profile Completion
                    </p>
                    <p className="text-xs text-muted-foreground" data-testid="text-completion-description">
                      Complete all required fields to continue
                    </p>
                    <p className="text-xs text-muted-foreground mt-1" data-testid="text-completion-progress">
                      Progress: {completionScore}/6 fields completed
                    </p>
                  </div>
                  <Badge 
                    variant={requiredFieldsCompleted ? 'default' : 'secondary'}
                    className="flex items-center space-x-1"
                    data-testid="badge-validation-status"
                  >
                    {requiredFieldsCompleted && (
                      <CheckCircle2 className="h-3 w-3" data-testid="icon-validation-complete" />
                    )}
                    <span>{requiredFieldsCompleted ? 'Ready' : 'Incomplete'}</span>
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

export default Step1PersonalProfileV2;