/**
 * Step 2: Business Core V2 Component
 * 
 * Refactored to use shadcn Form + react-hook-form with zodResolver validation.
 * Follows project architectural patterns for form management and validation.
 * Completely independent from V1 business core components.
 */

import { useEffect } from 'react';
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
  Plus,
  X,
  ExternalLink,
  CheckCircle2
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

interface Step2BusinessCoreV2Props {
  data: BusinessCoreV2;
  onUpdate: (data: BusinessCoreV2) => void;
  isLoading?: boolean;
  className?: string;
  readOnly?: boolean;
  showValidation?: boolean;
}

// =============================================================================
// SAMPLE DATA FOR SELECTION
// =============================================================================

const SAMPLE_CLIENT_TYPES = [
  'Homeowners', 'Small Businesses', 'Commercial Properties', 'Property Managers',
  'General Contractors', 'Architects', 'Real Estate Agents', 'Government Agencies',
  'Insurance Companies', 'Property Developers'
];

const SAMPLE_COMPANY_VALUES = [
  'Quality Workmanship', 'Customer Service', 'Reliability', 'Innovation',
  'Transparency', 'Safety First', 'Sustainability', 'Team Collaboration',
  'Continuous Improvement', 'Community Focus', 'Integrity', 'Excellence'
];

const SAMPLE_SOFTWARE_TOOLS = [
  'Xero', 'QuickBooks', 'MYOB', 'ServiceM8', 'Fergus', 'Tradify',
  'Microsoft Office', 'Google Workspace', 'Slack', 'Trello',
  'Canva', 'Adobe Creative Suite', 'CRM Systems', 'Project Management Tools'
];

const SOCIAL_PLATFORMS = [
  'Facebook', 'Instagram', 'LinkedIn', 'Twitter', 'TikTok', 
  'YouTube', 'Google Business Profile', 'Website Blog'
];

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export function Step2BusinessCoreV2({
  data,
  onUpdate,
  isLoading = false,
  className,
  readOnly = false,
  showValidation = true,
}: Step2BusinessCoreV2Props) {
  // Initialize form with zodResolver and default values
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

  // Watch for form changes and propagate to parent
  useEffect(() => {
    const subscription = form.watch((values) => {
      // Only update if values have actually changed
      const currentData = form.getValues();
      if (JSON.stringify(currentData) !== JSON.stringify(data)) {
        onUpdate(currentData as BusinessCoreV2);
      }
    });
    return () => subscription.unsubscribe();
  }, [form, data, onUpdate]);

  // Update form when external data changes
  useEffect(() => {
    if (JSON.stringify(data) !== JSON.stringify(form.getValues())) {
      form.reset({ ...DEFAULT_BUSINESS_CORE_V2, ...data });
    }
  }, [data, form]);

  // Helper to handle array field toggles
  const handleArrayFieldToggle = (field: keyof BusinessCoreV2, item: string) => {
    if (readOnly) return;
    
    const currentArray = form.getValues(field) as string[];
    const updatedArray = currentArray.includes(item)
      ? currentArray.filter(i => i !== item)
      : [...currentArray, item];
    
    form.setValue(field, updatedArray, { shouldValidate: true, shouldDirty: true });
  };

  // Helper to add social page
  const addSocialPage = (platform: string) => {
    if (readOnly) return;
    append({ platform, url: '', handle: '' });
  };

  // Calculate form completion
  const watchedValues = form.watch();
  const requiredFieldsCompleted = 
    watchedValues.industryType && 
    watchedValues.businessDescription && 
    watchedValues.businessRunningLength &&
    watchedValues.primaryClientTypes?.length > 0 &&
    watchedValues.coreCompanyValues?.length > 0;

  const completionScore = [
    watchedValues.website,
    watchedValues.industryType,
    watchedValues.businessRunningLength,
    watchedValues.businessDescription,
    watchedValues.primaryClientTypes?.length > 0,
    watchedValues.coreCompanyValues?.length > 0,
    watchedValues.currentSoftwareTools?.length > 0,
  ].filter(Boolean).length;

  return (
    <div 
      className={cn('space-y-6', className)}
      data-testid="step2-business-core-v2"
    >
      {/* Header */}
      <div className="text-center" data-testid="section-header">
        <div className="flex justify-center mb-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <Building2 className="h-6 w-6 text-primary" data-testid="icon-header" />
          </div>
        </div>
        <h2 className="text-2xl font-bold" data-testid="title-step2">
          Business Core
        </h2>
        <p className="text-muted-foreground" data-testid="description-step2">
          Tell us about your business fundamentals and core information
        </p>
      </div>

      <Form {...form}>
        <form className="space-y-6">
          {/* Basic Business Information */}
          <Card data-testid="card-basic-business">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Building2 className="h-5 w-5" data-testid="icon-basic-business" />
                <span>Business Information</span>
              </CardTitle>
              <CardDescription>
                Core business details and industry information
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Website URL */}
              <FormField
                control={form.control}
                name="website"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className="flex items-center space-x-1">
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
                    <FormLabel>Industry Type *</FormLabel>
                    <FormControl>
                      <div className="flex flex-wrap gap-2">
                        {INDUSTRY_TYPES_V2.map((industry) => (
                          <Button
                            key={industry}
                            type="button"
                            variant={field.value === industry ? "default" : "outline"}
                            size="sm"
                            className="h-auto p-2 text-xs"
                            disabled={readOnly}
                            onClick={() => form.setValue('industryType', industry, { shouldValidate: true })}
                            data-testid={`button-industry-${industry.toLowerCase().replace(/\s+/g, '-')}`}
                          >
                            {industry}
                          </Button>
                        ))}
                      </div>
                    </FormControl>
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
                    <FormLabel>How long has your business been running? *</FormLabel>
                    <FormControl>
                      <div className="flex flex-wrap gap-2">
                        {BUSINESS_RUNNING_LENGTH_OPTIONS.map((length) => (
                          <Button
                            key={length}
                            type="button"
                            variant={field.value === length ? "default" : "outline"}
                            size="sm"
                            className="h-auto p-2 text-xs"
                            disabled={readOnly}
                            onClick={() => form.setValue('businessRunningLength', length, { shouldValidate: true })}
                            data-testid={`button-business-length-${length}`}
                          >
                            {length.replace(/-/g, ' ')}
                          </Button>
                        ))}
                      </div>
                    </FormControl>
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
                    <FormLabel>Business Description *</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Describe your business, what you do, and what makes you unique..."
                        disabled={isLoading || readOnly}
                        rows={4}
                        data-testid="textarea-business-description"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage data-testid="error-business-description" />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {/* Primary Client Types */}
          <FormField
            control={form.control}
            name="primaryClientTypes"
            render={({ field }) => (
              <Card data-testid="card-client-types">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Users className="h-5 w-5" data-testid="icon-client-types" />
                    <span>Primary Client Types</span>
                  </CardTitle>
                  <CardDescription>
                    Who are your main customers and target market?
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormItem>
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
                              className="h-auto p-2 text-xs"
                              disabled={readOnly}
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
                      Selected: {field.value.length} client types
                    </FormDescription>
                    <FormMessage data-testid="error-primary-client-types" />
                  </FormItem>
                </CardContent>
              </Card>
            )}
          />

          {/* Core Company Values */}
          <FormField
            control={form.control}
            name="coreCompanyValues"
            render={({ field }) => (
              <Card data-testid="card-company-values">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Heart className="h-5 w-5" data-testid="icon-company-values" />
                    <span>Core Company Values</span>
                  </CardTitle>
                  <CardDescription>
                    What values drive your business and team culture?
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormItem>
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
                              className="h-auto p-2 text-xs"
                              disabled={readOnly}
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
                      Selected: {field.value.length} values
                    </FormDescription>
                    <FormMessage data-testid="error-core-company-values" />
                  </FormItem>
                </CardContent>
              </Card>
            )}
          />

          {/* Current Software Tools */}
          <FormField
            control={form.control}
            name="currentSoftwareTools"
            render={({ field }) => (
              <Card data-testid="card-software-tools">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Settings className="h-5 w-5" data-testid="icon-software-tools" />
                    <span>Current Software Tools</span>
                  </CardTitle>
                  <CardDescription>
                    What software and tools does your business currently use?
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormItem>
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
                              className="h-auto p-2 text-xs"
                              disabled={readOnly}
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
                      Selected: {field.value.length} tools
                    </FormDescription>
                    <FormMessage data-testid="error-current-software-tools" />
                  </FormItem>
                </CardContent>
              </Card>
            )}
          />

          {/* Social Media Presence */}
          <Card data-testid="card-social-presence">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Share2 className="h-5 w-5" data-testid="icon-social-presence" />
                <span>Social Media Presence</span>
              </CardTitle>
              <CardDescription>
                Where can customers find you online?
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Available Platforms */}
              <div>
                <FormLabel className="text-sm font-medium mb-2 block" data-testid="label-add-social-platform">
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
                <div className="space-y-3">
                  <Separator />
                  <FormLabel className="text-sm font-medium" data-testid="label-social-pages">
                    Your Social Pages:
                  </FormLabel>
                  {fields.map((field, index) => (
                    <div 
                      key={field.id}
                      className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3 border rounded-lg"
                      data-testid={`social-page-${index}`}
                    >
                      <div>
                        <FormLabel className="text-xs text-muted-foreground" data-testid={`text-platform-${index}`}>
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

          {/* Validation Summary */}
          {showValidation && (
            <Card className="border-muted" data-testid="card-validation-summary">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium" data-testid="text-completion-title">
                      Business Core Completion
                    </p>
                    <p className="text-xs text-muted-foreground" data-testid="text-completion-description">
                      Complete all required fields to continue
                    </p>
                    <p className="text-xs text-muted-foreground mt-1" data-testid="text-completion-progress">
                      Progress: {completionScore}/7 fields completed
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

export default Step2BusinessCoreV2;