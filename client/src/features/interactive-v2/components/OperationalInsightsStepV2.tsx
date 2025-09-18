/**
 * Operational Insights Step V2 Component
 * 
 * Step 3: Operational Insights component for Interactive V2 workflow.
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
 * - Critical: Uses formState.dirtyFields for nested object change detection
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
import { Slider } from '@/components/ui/slider';
import { Progress } from '@/components/ui/progress';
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
  Target, 
  Clock, 
  Users, 
  AlertTriangle, 
  TrendingUp, 
  BarChart3,
  CheckCircle2,
  Plus,
  X,
  Zap,
  Settings,
  Activity,
  Workflow,
  Gauge,
  MapPin,
  Shield,
  Cpu,
  Loader2,
  AlertCircle,
  Save
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { 
  OperationalInsightsV2,
  OperationalInsightsSchemaV2,
  TEAM_REMOTE_WORK_ARRANGEMENTS,
  DEFAULT_OPERATIONAL_INSIGHTS_V2 
} from '@shared/types/interactiveV2';

// =============================================================================
// COMPONENT INTERFACES
// =============================================================================

interface OperationalInsightsStepV2Props {
  data: OperationalInsightsV2;
  onUpdate: (data: OperationalInsightsV2) => void;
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

const SAMPLE_CHALLENGES = [
  'Time Management', 'Customer Communication', 'Team Coordination', 'Lead Generation',
  'Project Scheduling', 'Quality Control', 'Cost Management', 'Technology Integration',
  'Workflow Optimization', 'Staff Training', 'Client Retention', 'Compliance & Safety',
  'Resource Allocation', 'Performance Tracking', 'Document Management', 'Process Standardization'
];

const SAMPLE_CURRENT_TOOLS = [
  'Xero', 'QuickBooks', 'MYOB', 'ServiceM8', 'Fergus', 'Tradify',
  'Microsoft Office', 'Google Workspace', 'Slack', 'Trello', 'Asana',
  'Canva', 'Adobe Creative Suite', 'AutoCAD', 'SketchUp', 'Project Management Tools',
  'CRM Systems', 'Email Marketing', 'Social Media Management', 'Invoicing Software'
];

const SAMPLE_PROCESS_IMPROVEMENTS = [
  'Automated Invoicing', 'Digital Quote Generation', 'Customer Onboarding Process',
  'Project Timeline Management', 'Quality Assurance Checklist', 'Communication Protocols',
  'Document Standardization', 'Performance Reviews', 'Training Programs', 'Safety Procedures',
  'Inventory Management', 'Client Follow-up Process', 'Lead Qualification', 'Reporting Systems'
];

const SAMPLE_EFFICIENCY_METRICS = [
  'Project Completion Time', 'Customer Response Time', 'Revenue per Employee',
  'Customer Satisfaction Score', 'Lead Conversion Rate', 'Repeat Business Rate',
  'Profit Margins', 'Quality Score', 'On-time Delivery Rate', 'Cost per Project',
  'Employee Productivity', 'Client Retention Rate', 'Safety Record', 'Training Hours'
];

const SAMPLE_WORKFLOW_OPTIMIZATION = [
  'Lead to Quote Process', 'Project Planning Workflow', 'Customer Communication Flow',
  'Quality Control Process', 'Invoicing & Payment Process', 'Team Coordination',
  'Resource Scheduling', 'Document Management', 'Client Onboarding', 'Project Handover',
  'Performance Review Process', 'Training & Development', 'Health & Safety Protocols'
];

const SAMPLE_TECHNOLOGY_GAPS = [
  'Mobile Apps for Field Work', 'CRM Integration', 'Automated Scheduling',
  'Digital Signature Tools', 'Cloud-based File Storage', 'Real-time Communication',
  'Project Tracking Dashboard', 'Automated Reporting', 'Customer Portal', 'GPS Tracking',
  'Photo & Video Documentation', 'Inventory Management', 'Time Tracking', 'Analytics Tools'
];

const SAMPLE_RESOURCE_CONSTRAINTS = [
  'Limited Staff', 'Budget Constraints', 'Equipment Availability', 'Time Limitations',
  'Skill Gaps', 'Training Resources', 'Technology Limitations', 'Physical Space',
  'Material Availability', 'Cash Flow', 'Vehicle Fleet', 'Seasonal Fluctuations',
  'Regulatory Requirements', 'Insurance Costs', 'Market Competition'
];

const SAMPLE_PERFORMANCE_BOTTLENECKS = [
  'Quote Response Time', 'Project Scheduling Delays', 'Communication Breakdowns',
  'Quality Control Issues', 'Resource Allocation', 'Administrative Tasks',
  'Customer Approval Process', 'Material Procurement', 'Weather Dependencies',
  'Staff Availability', 'Equipment Maintenance', 'Invoice Processing', 'Client Changes'
];

const SAMPLE_TEAM_ROLES = [
  'Project Manager', 'Site Supervisor', 'Admin Assistant', 'Sales Representative',
  'Tradesperson', 'Apprentice', 'Quality Controller', 'Health & Safety Officer',
  'Customer Service', 'Finance Manager', 'Marketing Coordinator', 'Operations Manager'
];

// =============================================================================
// DEBOUNCING HOOK
// =============================================================================

function useDebounce<T extends (...args: any[]) => any>(callback: T, delay: number) {
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  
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

export function OperationalInsightsStepV2({
  data,
  onUpdate,
  isLoading = false,
  className,
  readOnly = false,
  showValidation = true,
  autoSave = true,
  workflowId,
}: OperationalInsightsStepV2Props) {
  // Initialize form with zodResolver and V2 schema
  const form = useForm<OperationalInsightsV2>({
    resolver: zodResolver(OperationalInsightsSchemaV2),
    defaultValues: {
      ...DEFAULT_OPERATIONAL_INSIGHTS_V2,
      ...data,
    },
    mode: 'onChange',
  });

  // Debounced update function to prevent high-frequency API calls
  const debouncedUpdate = useDebounce((newData: OperationalInsightsV2) => {
    onUpdate(newData);
  }, 500); // 500ms debounce for optimal UX

  // Manual save handler for when autoSave is disabled
  const handleManualSave = useCallback(() => {
    const currentData = form.getValues();
    onUpdate(currentData as OperationalInsightsV2);
  }, [form, onUpdate]);

  // Track dirty state for change detection - using formState.dirtyFields approach 
  // This is critical for proper nested object change detection
  const prevDirtyFieldsRef = useRef<any>({});
  
  // Watch for form changes using formState.dirtyFields (handles nested objects properly)
  useEffect(() => {
    if (readOnly) return;

    const subscription = form.watch((values, { type }) => {
      // Use formState.dirtyFields to detect any changes, including nested objects
      const dirtyFields = form.formState.dirtyFields;
      
      // Check if there are any dirty fields (this handles nested objects properly)
      const hasAnyDirtyFields = Object.keys(dirtyFields).length > 0;
      
      // For nested objects like timeAllocation, teamStructure, busyImpact, 
      // react-hook-form correctly tracks dirty state even when object references are mutated in place
      const dirtyFieldsChanged = JSON.stringify(dirtyFields) !== JSON.stringify(prevDirtyFieldsRef.current);
      
      if (hasAnyDirtyFields && (dirtyFieldsChanged || autoSave)) {
        prevDirtyFieldsRef.current = dirtyFields;
        
        if (autoSave) {
          const currentData = form.getValues() as OperationalInsightsV2;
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
    const currentFormData = JSON.stringify(form.getValues());
    const newData = JSON.stringify({ ...DEFAULT_OPERATIONAL_INSIGHTS_V2, ...data });
    
    if (currentFormData !== newData) {
      form.reset({ ...DEFAULT_OPERATIONAL_INSIGHTS_V2, ...data });
      prevDirtyFieldsRef.current = {};
    }
  }, [data, form]);

  // Helper to handle array field toggles (V1 UI pattern)
  const handleArrayFieldToggle = useCallback((field: keyof OperationalInsightsV2, item: string) => {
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
  }, [form, readOnly, isLoading]);

  // Form validation state - tie to actual Zod validation
  const formErrors = form.formState.errors;
  const hasErrors = Object.keys(formErrors).length > 0;
  const formIsValid = form.formState.isValid;
  const isDirty = form.formState.isDirty;
  
  // Calculate actual completion based on Zod schema requirements
  const watchedValues = form.watch();
  
  // Calculate time allocation total
  const timeAllocationTotal = Object.values(watchedValues.timeAllocation || {})
    .reduce((sum, val) => sum + (val || 0), 0);
  
  // Schema requires: currentChallenges (min 1), currentTools (min 1), processImprovements (min 1)
  // Plus timeAllocation must total 100%, teamStructure.totalEmployees > 0
  const requiredFieldsCompletion = [
    watchedValues.currentChallenges?.length > 0,
    watchedValues.currentTools?.length > 0,
    watchedValues.processImprovements?.length > 0,
    timeAllocationTotal === 100,
    watchedValues.teamStructure?.totalEmployees > 0
  ];
  
  const optionalFieldsCompletion = [
    watchedValues.efficiencyMetrics?.length > 0,
    watchedValues.workflowOptimization?.length > 0,
    watchedValues.technologyGaps?.length > 0,
    watchedValues.resourceConstraints?.length > 0,
    watchedValues.performanceBottlenecks?.length > 0,
    watchedValues.teamStructure?.roles?.length > 0,
    watchedValues.goals12Months?.suggestedGoals?.length > 0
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
      data-testid="operational-insights-step-v2"
    >
      {/* Header Section - V1 UI Recreation */}
      <div className="text-center space-y-4" data-testid="section-header">
        <div className="flex justify-center mb-6">
          <div className="flex h-16 w-16 items-center justify-center rounded-full bg-primary/10 border-2 border-primary/20">
            <Target className="h-8 w-8 text-primary" data-testid="icon-header-target" />
          </div>
        </div>
        <div className="space-y-2">
          <h1 className="text-3xl font-bold text-foreground" data-testid="title-operational-insights">
            Operational Insights
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto" data-testid="subtitle-operational-insights">
            Help us understand your operational challenges, tools, processes, and team structure to optimize your business workflow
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
                  onClick={handleManualSave}
                  size="sm"
                  variant="outline"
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
        
        {/* Progress Bar */}
        <div className="max-w-md mx-auto" data-testid="progress-container">
          <Progress value={completionPercentage} className="h-2" data-testid="progress-bar" />
        </div>
      </div>

      <Form {...form}>
        <form className="space-y-8" data-testid="form-operational-insights">
          
          {/* Current Challenges */}
          <FormField
            control={form.control}
            name="currentChallenges"
            render={({ field }) => (
              <Card data-testid="card-current-challenges">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <AlertTriangle className="h-5 w-5 text-orange-500" data-testid="icon-challenges" />
                    <span>Current Business Challenges *</span>
                  </CardTitle>
                  <CardDescription>
                    What are the main operational challenges your business faces today?
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormItem>
                    <FormControl>
                      <div className="flex flex-wrap gap-2" data-testid="challenges-selection">
                        {SAMPLE_CHALLENGES.map((challenge) => {
                          const isSelected = field.value.includes(challenge);
                          return (
                            <Button
                              key={challenge}
                              type="button"
                              variant={isSelected ? "default" : "outline"}
                              size="sm"
                              className="h-auto p-2 text-xs"
                              disabled={readOnly || isLoading}
                              onClick={() => handleArrayFieldToggle('currentChallenges', challenge)}
                              data-testid={`button-challenge-${challenge.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                            >
                              {challenge}
                              {isSelected && (
                                <X className="ml-1 h-3 w-3" data-testid={`icon-remove-challenge-${challenge.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`} />
                              )}
                            </Button>
                          );
                        })}
                      </div>
                    </FormControl>
                    <FormDescription data-testid="description-challenges">
                      Selected: {field.value.length} challenges (minimum 1 required)
                    </FormDescription>
                    <FormMessage data-testid="error-current-challenges" />
                  </FormItem>
                </CardContent>
              </Card>
            )}
          />

          {/* Current Tools and Systems */}
          <FormField
            control={form.control}
            name="currentTools"
            render={({ field }) => (
              <Card data-testid="card-current-tools">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Settings className="h-5 w-5 text-blue-500" data-testid="icon-tools" />
                    <span>Current Tools and Systems *</span>
                  </CardTitle>
                  <CardDescription>
                    What software tools and systems does your business currently use?
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormItem>
                    <FormControl>
                      <div className="flex flex-wrap gap-2" data-testid="tools-selection">
                        {SAMPLE_CURRENT_TOOLS.map((tool) => {
                          const isSelected = field.value.includes(tool);
                          return (
                            <Button
                              key={tool}
                              type="button"
                              variant={isSelected ? "default" : "outline"}
                              size="sm"
                              className="h-auto p-2 text-xs"
                              disabled={readOnly || isLoading}
                              onClick={() => handleArrayFieldToggle('currentTools', tool)}
                              data-testid={`button-tool-${tool.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                            >
                              {tool}
                              {isSelected && (
                                <X className="ml-1 h-3 w-3" data-testid={`icon-remove-tool-${tool.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`} />
                              )}
                            </Button>
                          );
                        })}
                      </div>
                    </FormControl>
                    <FormDescription data-testid="description-tools">
                      Selected: {field.value.length} tools (minimum 1 required)
                    </FormDescription>
                    <FormMessage data-testid="error-current-tools" />
                  </FormItem>
                </CardContent>
              </Card>
            )}
          />

          {/* Process Improvements Needed */}
          <FormField
            control={form.control}
            name="processImprovements"
            render={({ field }) => (
              <Card data-testid="card-process-improvements">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <Workflow className="h-5 w-5 text-purple-500" data-testid="icon-process-improvements" />
                    <span>Process Improvements Needed *</span>
                  </CardTitle>
                  <CardDescription>
                    What processes in your business need improvement or optimization?
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormItem>
                    <FormControl>
                      <div className="flex flex-wrap gap-2" data-testid="process-improvements-selection">
                        {SAMPLE_PROCESS_IMPROVEMENTS.map((improvement) => {
                          const isSelected = field.value.includes(improvement);
                          return (
                            <Button
                              key={improvement}
                              type="button"
                              variant={isSelected ? "default" : "outline"}
                              size="sm"
                              className="h-auto p-2 text-xs"
                              disabled={readOnly || isLoading}
                              onClick={() => handleArrayFieldToggle('processImprovements', improvement)}
                              data-testid={`button-improvement-${improvement.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                            >
                              {improvement}
                              {isSelected && (
                                <X className="ml-1 h-3 w-3" data-testid={`icon-remove-improvement-${improvement.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`} />
                              )}
                            </Button>
                          );
                        })}
                      </div>
                    </FormControl>
                    <FormDescription data-testid="description-process-improvements">
                      Selected: {field.value.length} improvements (minimum 1 required)
                    </FormDescription>
                    <FormMessage data-testid="error-process-improvements" />
                  </FormItem>
                </CardContent>
              </Card>
            )}
          />

          {/* Time Allocation */}
          <Card data-testid="card-time-allocation">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Clock className="h-5 w-5 text-green-500" data-testid="icon-time-allocation" />
                <span>Time Allocation *</span>
              </CardTitle>
              <CardDescription>
                How do you currently spend your work time? (Must total 100%)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              
              {/* Admin Work */}
              <FormField
                control={form.control}
                name="timeAllocation.adminWork"
                render={({ field }) => (
                  <FormItem data-testid="form-item-admin-work">
                    <div className="flex items-center justify-between">
                      <FormLabel>Admin Work</FormLabel>
                      <Badge variant="outline" data-testid="badge-admin-work-value">
                        {field.value}%
                      </Badge>
                    </div>
                    <FormControl>
                      <Slider
                        value={[field.value]}
                        onValueChange={([value]) => field.onChange(value)}
                        max={100}
                        step={5}
                        disabled={isLoading || readOnly}
                        data-testid="slider-admin-work"
                      />
                    </FormControl>
                    <FormMessage data-testid="error-admin-work" />
                  </FormItem>
                )}
              />

              {/* Client Work */}
              <FormField
                control={form.control}
                name="timeAllocation.clientWork"
                render={({ field }) => (
                  <FormItem data-testid="form-item-client-work">
                    <div className="flex items-center justify-between">
                      <FormLabel>Client Work</FormLabel>
                      <Badge variant="outline" data-testid="badge-client-work-value">
                        {field.value}%
                      </Badge>
                    </div>
                    <FormControl>
                      <Slider
                        value={[field.value]}
                        onValueChange={([value]) => field.onChange(value)}
                        max={100}
                        step={5}
                        disabled={isLoading || readOnly}
                        data-testid="slider-client-work"
                      />
                    </FormControl>
                    <FormMessage data-testid="error-client-work" />
                  </FormItem>
                )}
              />

              {/* Business Development */}
              <FormField
                control={form.control}
                name="timeAllocation.businessDevelopment"
                render={({ field }) => (
                  <FormItem data-testid="form-item-business-development">
                    <div className="flex items-center justify-between">
                      <FormLabel>Business Development</FormLabel>
                      <Badge variant="outline" data-testid="badge-business-development-value">
                        {field.value}%
                      </Badge>
                    </div>
                    <FormControl>
                      <Slider
                        value={[field.value]}
                        onValueChange={([value]) => field.onChange(value)}
                        max={100}
                        step={5}
                        disabled={isLoading || readOnly}
                        data-testid="slider-business-development"
                      />
                    </FormControl>
                    <FormMessage data-testid="error-business-development" />
                  </FormItem>
                )}
              />

              {/* Other */}
              <FormField
                control={form.control}
                name="timeAllocation.other"
                render={({ field }) => (
                  <FormItem data-testid="form-item-other">
                    <div className="flex items-center justify-between">
                      <FormLabel>Other</FormLabel>
                      <Badge variant="outline" data-testid="badge-other-value">
                        {field.value}%
                      </Badge>
                    </div>
                    <FormControl>
                      <Slider
                        value={[field.value]}
                        onValueChange={([value]) => field.onChange(value)}
                        max={100}
                        step={5}
                        disabled={isLoading || readOnly}
                        data-testid="slider-other"
                      />
                    </FormControl>
                    <FormMessage data-testid="error-other" />
                  </FormItem>
                )}
              />

              <Separator />
              
              <div className="flex items-center justify-between" data-testid="time-allocation-summary">
                <span className="text-sm font-medium" data-testid="text-total-allocation">
                  Total Allocation:
                </span>
                <Badge 
                  variant={timeAllocationTotal === 100 ? 'default' : 'destructive'}
                  data-testid="badge-time-allocation-total"
                >
                  {timeAllocationTotal}%
                </Badge>
              </div>
              {timeAllocationTotal !== 100 && (
                <p className="text-sm text-muted-foreground" data-testid="text-allocation-warning">
                  {timeAllocationTotal < 100 
                    ? `Add ${100 - timeAllocationTotal}% more to reach 100%`
                    : `Reduce by ${timeAllocationTotal - 100}% to reach 100%`
                  }
                </p>
              )}
            </CardContent>
          </Card>

          {/* Team Structure */}
          <Card data-testid="card-team-structure">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Users className="h-5 w-5 text-indigo-500" data-testid="icon-team-structure" />
                <span>Team Structure *</span>
              </CardTitle>
              <CardDescription>
                Tell us about your current team setup and organization
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                {/* Total Employees */}
                <FormField
                  control={form.control}
                  name="teamStructure.totalEmployees"
                  render={({ field }) => (
                    <FormItem data-testid="form-item-total-employees">
                      <FormLabel>Total Employees (including yourself) *</FormLabel>
                      <FormControl>
                        <Input
                          type="number"
                          min="1"
                          max="1000"
                          disabled={isLoading || readOnly}
                          data-testid="input-total-employees"
                          {...field}
                          onChange={(e) => field.onChange(parseInt(e.target.value) || 1)}
                        />
                      </FormControl>
                      <FormMessage data-testid="error-total-employees" />
                    </FormItem>
                  )}
                />
                
                {/* Remote Work Arrangement */}
                <FormField
                  control={form.control}
                  name="teamStructure.remoteWorkArrangement"
                  render={({ field }) => (
                    <FormItem data-testid="form-item-remote-work">
                      <FormLabel>Remote Work Arrangement</FormLabel>
                      <FormControl>
                        <div className="flex flex-wrap gap-2" data-testid="remote-work-selection">
                          {TEAM_REMOTE_WORK_ARRANGEMENTS.map((arrangement) => (
                            <Button
                              key={arrangement}
                              type="button"
                              variant={field.value === arrangement ? "default" : "outline"}
                              size="sm"
                              className="h-auto p-2 text-xs capitalize"
                              disabled={readOnly || isLoading}
                              onClick={() => field.onChange(arrangement)}
                              data-testid={`button-remote-work-${arrangement}`}
                            >
                              {arrangement}
                            </Button>
                          ))}
                        </div>
                      </FormControl>
                      <FormMessage data-testid="error-remote-work-arrangement" />
                    </FormItem>
                  )}
                />
              </div>
              
              {/* Team Roles */}
              <FormField
                control={form.control}
                name="teamStructure.roles"
                render={({ field }) => (
                  <FormItem data-testid="form-item-team-roles">
                    <FormLabel>Team Roles</FormLabel>
                    <FormControl>
                      <div className="flex flex-wrap gap-2" data-testid="team-roles-selection">
                        {SAMPLE_TEAM_ROLES.map((role) => {
                          const isSelected = field.value.includes(role);
                          return (
                            <Button
                              key={role}
                              type="button"
                              variant={isSelected ? "default" : "outline"}
                              size="sm"
                              className="h-auto p-2 text-xs"
                              disabled={readOnly || isLoading}
                              onClick={() => {
                                const updatedRoles = isSelected
                                  ? field.value.filter(r => r !== role)
                                  : [...field.value, role];
                                field.onChange(updatedRoles);
                              }}
                              data-testid={`button-role-${role.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                            >
                              {role}
                              {isSelected && (
                                <X className="ml-1 h-3 w-3" data-testid={`icon-remove-role-${role.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`} />
                              )}
                            </Button>
                          );
                        })}
                      </div>
                    </FormControl>
                    <FormDescription data-testid="description-team-roles">
                      Selected: {field.value.length} roles
                    </FormDescription>
                    <FormMessage data-testid="error-team-roles" />
                  </FormItem>
                )}
              />
              
              {/* Organization Structure */}
              <FormField
                control={form.control}
                name="teamStructure.organizationChart"
                render={({ field }) => (
                  <FormItem data-testid="form-item-organization-chart">
                    <FormLabel>Organization Structure (Optional)</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Describe your organization structure, reporting lines, or team hierarchy..."
                        disabled={isLoading || readOnly}
                        rows={3}
                        data-testid="textarea-organization-chart"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage data-testid="error-organization-chart" />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          {/* Optional Fields Section */}
          <div className="space-y-6" data-testid="section-optional-fields">
            <div className="text-center">
              <h3 className="text-lg font-semibold text-foreground mb-2" data-testid="title-optional">
                Additional Insights (Optional)
              </h3>
              <p className="text-sm text-muted-foreground" data-testid="description-optional">
                These optional fields help provide more detailed insights into your operations
              </p>
            </div>

            {/* Efficiency Metrics */}
            <FormField
              control={form.control}
              name="efficiencyMetrics"
              render={({ field }) => (
                <Card data-testid="card-efficiency-metrics">
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                      <Gauge className="h-5 w-5 text-teal-500" data-testid="icon-efficiency-metrics" />
                      <span>Efficiency Metrics</span>
                    </CardTitle>
                    <CardDescription>
                      What metrics do you track to measure business efficiency and performance?
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <FormItem>
                      <FormControl>
                        <div className="flex flex-wrap gap-2" data-testid="efficiency-metrics-selection">
                          {SAMPLE_EFFICIENCY_METRICS.map((metric) => {
                            const isSelected = field.value.includes(metric);
                            return (
                              <Button
                                key={metric}
                                type="button"
                                variant={isSelected ? "default" : "outline"}
                                size="sm"
                                className="h-auto p-2 text-xs"
                                disabled={readOnly || isLoading}
                                onClick={() => handleArrayFieldToggle('efficiencyMetrics', metric)}
                                data-testid={`button-metric-${metric.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                              >
                                {metric}
                                {isSelected && (
                                  <X className="ml-1 h-3 w-3" data-testid={`icon-remove-metric-${metric.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`} />
                                )}
                              </Button>
                            );
                          })}
                        </div>
                      </FormControl>
                      <FormDescription data-testid="description-efficiency-metrics">
                        Selected: {field.value.length} metrics
                      </FormDescription>
                    </FormItem>
                  </CardContent>
                </Card>
              )}
            />

            {/* Workflow Optimization Areas */}
            <FormField
              control={form.control}
              name="workflowOptimization"
              render={({ field }) => (
                <Card data-testid="card-workflow-optimization">
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                      <Activity className="h-5 w-5 text-cyan-500" data-testid="icon-workflow-optimization" />
                      <span>Workflow Optimization Areas</span>
                    </CardTitle>
                    <CardDescription>
                      Which workflows or processes could benefit from optimization?
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <FormItem>
                      <FormControl>
                        <div className="flex flex-wrap gap-2" data-testid="workflow-optimization-selection">
                          {SAMPLE_WORKFLOW_OPTIMIZATION.map((area) => {
                            const isSelected = field.value.includes(area);
                            return (
                              <Button
                                key={area}
                                type="button"
                                variant={isSelected ? "default" : "outline"}
                                size="sm"
                                className="h-auto p-2 text-xs"
                                disabled={readOnly || isLoading}
                                onClick={() => handleArrayFieldToggle('workflowOptimization', area)}
                                data-testid={`button-workflow-${area.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                              >
                                {area}
                                {isSelected && (
                                  <X className="ml-1 h-3 w-3" data-testid={`icon-remove-workflow-${area.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`} />
                                )}
                              </Button>
                            );
                          })}
                        </div>
                      </FormControl>
                      <FormDescription data-testid="description-workflow-optimization">
                        Selected: {field.value.length} optimization areas
                      </FormDescription>
                    </FormItem>
                  </CardContent>
                </Card>
              )}
            />

            {/* Technology Gaps */}
            <FormField
              control={form.control}
              name="technologyGaps"
              render={({ field }) => (
                <Card data-testid="card-technology-gaps">
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                      <Cpu className="h-5 w-5 text-pink-500" data-testid="icon-technology-gaps" />
                      <span>Technology Gaps</span>
                    </CardTitle>
                    <CardDescription>
                      What technology solutions are you missing that could help your business?
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <FormItem>
                      <FormControl>
                        <div className="flex flex-wrap gap-2" data-testid="technology-gaps-selection">
                          {SAMPLE_TECHNOLOGY_GAPS.map((gap) => {
                            const isSelected = field.value.includes(gap);
                            return (
                              <Button
                                key={gap}
                                type="button"
                                variant={isSelected ? "default" : "outline"}
                                size="sm"
                                className="h-auto p-2 text-xs"
                                disabled={readOnly || isLoading}
                                onClick={() => handleArrayFieldToggle('technologyGaps', gap)}
                                data-testid={`button-tech-gap-${gap.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                              >
                                {gap}
                                {isSelected && (
                                  <X className="ml-1 h-3 w-3" data-testid={`icon-remove-tech-gap-${gap.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`} />
                                )}
                              </Button>
                            );
                          })}
                        </div>
                      </FormControl>
                      <FormDescription data-testid="description-technology-gaps">
                        Selected: {field.value.length} technology gaps
                      </FormDescription>
                    </FormItem>
                  </CardContent>
                </Card>
              )}
            />

            {/* Resource Constraints */}
            <FormField
              control={form.control}
              name="resourceConstraints"
              render={({ field }) => (
                <Card data-testid="card-resource-constraints">
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                      <Shield className="h-5 w-5 text-red-500" data-testid="icon-resource-constraints" />
                      <span>Resource Constraints</span>
                    </CardTitle>
                    <CardDescription>
                      What resource limitations does your business currently face?
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <FormItem>
                      <FormControl>
                        <div className="flex flex-wrap gap-2" data-testid="resource-constraints-selection">
                          {SAMPLE_RESOURCE_CONSTRAINTS.map((constraint) => {
                            const isSelected = field.value.includes(constraint);
                            return (
                              <Button
                                key={constraint}
                                type="button"
                                variant={isSelected ? "default" : "outline"}
                                size="sm"
                                className="h-auto p-2 text-xs"
                                disabled={readOnly || isLoading}
                                onClick={() => handleArrayFieldToggle('resourceConstraints', constraint)}
                                data-testid={`button-constraint-${constraint.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                              >
                                {constraint}
                                {isSelected && (
                                  <X className="ml-1 h-3 w-3" data-testid={`icon-remove-constraint-${constraint.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`} />
                                )}
                              </Button>
                            );
                          })}
                        </div>
                      </FormControl>
                      <FormDescription data-testid="description-resource-constraints">
                        Selected: {field.value.length} constraints
                      </FormDescription>
                    </FormItem>
                  </CardContent>
                </Card>
              )}
            />

            {/* Performance Bottlenecks */}
            <FormField
              control={form.control}
              name="performanceBottlenecks"
              render={({ field }) => (
                <Card data-testid="card-performance-bottlenecks">
                  <CardHeader>
                    <CardTitle className="flex items-center space-x-2">
                      <BarChart3 className="h-5 w-5 text-amber-500" data-testid="icon-performance-bottlenecks" />
                      <span>Performance Bottlenecks</span>
                    </CardTitle>
                    <CardDescription>
                      Where do you experience the most significant slowdowns or bottlenecks in your operations?
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <FormItem>
                      <FormControl>
                        <div className="flex flex-wrap gap-2" data-testid="performance-bottlenecks-selection">
                          {SAMPLE_PERFORMANCE_BOTTLENECKS.map((bottleneck) => {
                            const isSelected = field.value.includes(bottleneck);
                            return (
                              <Button
                                key={bottleneck}
                                type="button"
                                variant={isSelected ? "default" : "outline"}
                                size="sm"
                                className="h-auto p-2 text-xs"
                                disabled={readOnly || isLoading}
                                onClick={() => handleArrayFieldToggle('performanceBottlenecks', bottleneck)}
                                data-testid={`button-bottleneck-${bottleneck.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                              >
                                {bottleneck}
                                {isSelected && (
                                  <X className="ml-1 h-3 w-3" data-testid={`icon-remove-bottleneck-${bottleneck.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`} />
                                )}
                              </Button>
                            );
                          })}
                        </div>
                      </FormControl>
                      <FormDescription data-testid="description-performance-bottlenecks">
                        Selected: {field.value.length} bottlenecks
                      </FormDescription>
                    </FormItem>
                  </CardContent>
                </Card>
              )}
            />
          </div>

          {/* Summary Section - V1 UI Recreation */}
          {showValidation && (
            <Card className="border-primary/20 bg-primary/5" data-testid="card-summary">
              <CardHeader>
                <CardTitle className="flex items-center space-x-2">
                  <CheckCircle2 className="h-5 w-5 text-primary" data-testid="icon-summary" />
                  <span>Section Summary</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="text-center" data-testid="summary-completion">
                    <div className="text-2xl font-bold text-primary">{completionPercentage}%</div>
                    <div className="text-xs text-muted-foreground">Complete</div>
                  </div>
                  <div className="text-center" data-testid="summary-challenges">
                    <div className="text-2xl font-bold text-foreground">{watchedValues.currentChallenges?.length || 0}</div>
                    <div className="text-xs text-muted-foreground">Challenges</div>
                  </div>
                  <div className="text-center" data-testid="summary-tools">
                    <div className="text-2xl font-bold text-foreground">{watchedValues.currentTools?.length || 0}</div>
                    <div className="text-xs text-muted-foreground">Tools</div>
                  </div>
                  <div className="text-center" data-testid="summary-team-size">
                    <div className="text-2xl font-bold text-foreground">{watchedValues.teamStructure?.totalEmployees || 0}</div>
                    <div className="text-xs text-muted-foreground">Team Size</div>
                  </div>
                </div>
                
                {hasErrors && (
                  <div className="mt-4" data-testid="summary-errors">
                    <p className="text-sm text-red-600 flex items-center">
                      <AlertCircle className="h-4 w-4 mr-2" />
                      Please correct the validation errors above to continue.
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