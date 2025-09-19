/**
 * Step 3: Operational Insights V2 Component
 * 
 * Refactored to use shadcn Form + react-hook-form with zodResolver validation.
 * Follows project architectural patterns for form management and validation.
 * Completely independent from V1 operational insights components.
 */

import { useEffect, useCallback } from 'react';
import { useForm, useFieldArray, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Slider } from '@/components/ui/slider';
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
  Zap
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { 
  OperationalInsightsV2,
  OperationalInsightsSchemaV2,
  TimeAllocationV2,
  TeamStructureV2,
  GoalV2,
  GOAL_CATEGORIES,
  GOAL_PRIORITIES,
  GOAL_TIMEFRAMES,
  TEAM_REMOTE_WORK_ARRANGEMENTS,
  DEFAULT_OPERATIONAL_INSIGHTS_V2
} from '@shared/types/interactiveV2';

// =============================================================================
// COMPONENT INTERFACES
// =============================================================================

interface Step3OperationalInsightsV2Props {
  data: OperationalInsightsV2;
  onUpdate: (data: OperationalInsightsV2) => void;
  isLoading?: boolean;
  className?: string;
  readOnly?: boolean;
  showValidation?: boolean;
}

// =============================================================================
// SAMPLE DATA FOR SELECTION
// =============================================================================

const SAMPLE_CHALLENGES = [
  'Time Management', 'Customer Communication', 'Team Coordination', 'Lead Generation',
  'Project Scheduling', 'Quality Control', 'Cost Management', 'Technology Integration',
  'Workflow Optimization', 'Staff Training', 'Client Retention', 'Compliance & Safety'
];

const SAMPLE_ROLES = [
  'Project Manager', 'Site Supervisor', 'Admin Assistant', 'Sales Representative',
  'Tradesperson', 'Apprentice', 'Quality Controller', 'Health & Safety Officer',
  'Customer Service', 'Finance Manager', 'Marketing Coordinator', 'Operations Manager'
];

const SAMPLE_SUGGESTED_GOALS = [
  'Improve client response times by 50%',
  'Implement automated scheduling system',
  'Increase customer satisfaction scores',
  'Expand team by 2 members',
  'Improve profit margins by 15%',
  'Launch digital marketing campaign',
  'Streamline project workflows',
  'Enhance quality control processes'
];

// =============================================================================
// MAIN COMPONENT
// =============================================================================

export function Step3OperationalInsightsV2({
  data,
  onUpdate,
  isLoading = false,
  className,
  readOnly = false,
  showValidation = true,
}: Step3OperationalInsightsV2Props) {
  // Ensure data has complete structure with defaults
  const safeData = {
    ...DEFAULT_OPERATIONAL_INSIGHTS_V2,
    ...data,
    // Ensure nested objects exist
    goals12Months: {
      ...DEFAULT_OPERATIONAL_INSIGHTS_V2.goals12Months,
      ...(data?.goals12Months || {}),
      // Ensure arrays are always arrays
      transcriptGoals: data?.goals12Months?.transcriptGoals || [],
      industryBenchmarkGoals: data?.goals12Months?.industryBenchmarkGoals || [],
      suggestedGoals: data?.goals12Months?.suggestedGoals || []
    },
    timeAllocation: {
      ...DEFAULT_OPERATIONAL_INSIGHTS_V2.timeAllocation,
      ...(data?.timeAllocation || {})
    },
    teamStructure: {
      ...DEFAULT_OPERATIONAL_INSIGHTS_V2.teamStructure,
      ...(data?.teamStructure || {}),
      roles: data?.teamStructure?.roles || []
    },
    // Ensure all arrays are defined
    currentChallenges: data?.currentChallenges || [],
    currentTools: data?.currentTools || [],
    processImprovements: data?.processImprovements || [],
    efficiencyMetrics: data?.efficiencyMetrics || [],
    workflowOptimization: data?.workflowOptimization || [],
    technologyGaps: data?.technologyGaps || [],
    resourceConstraints: data?.resourceConstraints || [],
    performanceBottlenecks: data?.performanceBottlenecks || []
  };

  // Initialize form with zodResolver and safe default values
  const form = useForm<OperationalInsightsV2>({
    resolver: zodResolver(OperationalInsightsSchemaV2),
    defaultValues: safeData,
    mode: 'onChange',
  });

  // UseFieldArray for goals management - now safe because goals12Months.suggestedGoals is guaranteed
  const { fields: goalFields, append: appendGoal, remove: removeGoal } = useFieldArray({
    control: form.control,
    name: 'goals12Months.suggestedGoals',
  });

  // Watch time allocation for total calculation
  const timeAllocation = useWatch({
    control: form.control,
    name: 'timeAllocation',
  });

  const timeAllocationTotal = Object.values(timeAllocation || DEFAULT_OPERATIONAL_INSIGHTS_V2.timeAllocation)
    .reduce((sum, val) => sum + (val || 0), 0);

  // Watch for form changes and propagate to parent
  useEffect(() => {
    const subscription = form.watch((values) => {
      // Only update if values have actually changed
      const currentData = form.getValues();
      if (JSON.stringify(currentData) !== JSON.stringify(data)) {
        onUpdate(currentData as OperationalInsightsV2);
      }
    });
    return () => subscription.unsubscribe();
  }, [form, data, onUpdate]);

  // Update form when external data changes
  useEffect(() => {
    if (JSON.stringify(data) !== JSON.stringify(form.getValues())) {
      form.reset(safeData);
    }
  }, [data, form, safeData]);

  // Helper to handle array field toggles
  const handleArrayFieldToggle = useCallback((field: keyof OperationalInsightsV2, item: string) => {
    if (readOnly) return;
    
    const currentArray = form.getValues(field) as string[];
    const updatedArray = currentArray.includes(item)
      ? currentArray.filter(i => i !== item)
      : [...currentArray, item];
    
    form.setValue(field, updatedArray, { shouldValidate: true, shouldDirty: true });
  }, [form, readOnly]);

  // Helper to handle team structure role toggles
  const handleTeamRoleToggle = useCallback((role: string) => {
    if (readOnly) return;
    
    const currentRoles = form.getValues('teamStructure.roles');
    const updatedRoles = currentRoles.includes(role)
      ? currentRoles.filter(r => r !== role)
      : [...currentRoles, role];
    
    form.setValue('teamStructure.roles', updatedRoles, { shouldValidate: true, shouldDirty: true });
  }, [form, readOnly]);

  // Helper to add suggested goal
  const addSuggestedGoal = useCallback((goalText: string) => {
    if (readOnly) return;
    
    const newGoal: GoalV2 = {
      goal: goalText,
      category: 'operational',
      priority: 'medium',
      timeframe: 'Q2',
      source: 'ai',
    };
    
    appendGoal(newGoal);
  }, [appendGoal, readOnly]);

  // Calculate form completion
  const watchedValues = form.watch();
  const requiredFieldsCompleted = 
    watchedValues.currentChallenges?.length > 0 && 
    timeAllocationTotal === 100 &&
    watchedValues.teamStructure?.totalEmployees > 0;

  const completionScore = [
    watchedValues.currentChallenges?.length > 0,
    timeAllocationTotal === 100,
    watchedValues.teamStructure?.totalEmployees > 0,
    watchedValues.teamStructure?.roles?.length > 0,
    watchedValues.teamStructure?.remoteWorkArrangement,
    watchedValues.goals12Months?.suggestedGoals?.length > 0,
  ].filter(Boolean).length;

  return (
    <div 
      className={cn('space-y-6', className)}
      data-testid="step3-operational-insights-v2"
    >
      {/* Header */}
      <div className="text-center" data-testid="section-header">
        <div className="flex justify-center mb-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-primary/10">
            <Target className="h-6 w-6 text-primary" data-testid="icon-header" />
          </div>
        </div>
        <h2 className="text-2xl font-bold" data-testid="title-step3">
          Operational Insights
        </h2>
        <p className="text-muted-foreground" data-testid="description-step3">
          Help us understand your team structure, goals, and operational challenges
        </p>
      </div>

      <Form {...form}>
        <form className="space-y-6">
          {/* Current Challenges */}
          <FormField
            control={form.control}
            name="currentChallenges"
            render={({ field }) => (
              <Card data-testid="card-challenges">
                <CardHeader>
                  <CardTitle className="flex items-center space-x-2">
                    <AlertTriangle className="h-5 w-5" data-testid="icon-challenges" />
                    <span>Current Business Challenges</span>
                  </CardTitle>
                  <CardDescription>
                    What are the main challenges your business faces today?
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormItem>
                    <FormControl>
                      <div className="flex flex-wrap gap-2">
                        {SAMPLE_CHALLENGES.map((challenge) => {
                          const isSelected = field.value.includes(challenge);
                          return (
                            <Button
                              key={challenge}
                              type="button"
                              variant={isSelected ? "default" : "outline"}
                              size="sm"
                              className="h-auto p-2 text-xs"
                              disabled={readOnly}
                              onClick={() => handleArrayFieldToggle('currentChallenges', challenge)}
                              data-testid={`button-challenge-${challenge.toLowerCase().replace(/\s+/g, '-')}`}
                            >
                              {challenge}
                              {isSelected && (
                                <X className="ml-1 h-3 w-3" data-testid={`icon-remove-challenge-${challenge.toLowerCase().replace(/\s+/g, '-')}`} />
                              )}
                            </Button>
                          );
                        })}
                      </div>
                    </FormControl>
                    <FormDescription data-testid="description-challenges">
                      Selected: {field.value.length} challenges
                    </FormDescription>
                    <FormMessage data-testid="error-current-challenges" />
                  </FormItem>
                </CardContent>
              </Card>
            )}
          />

          {/* Time Allocation */}
          <Card data-testid="card-time-allocation">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Clock className="h-5 w-5" data-testid="icon-time-allocation" />
                <span>Time Allocation</span>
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
                  <FormItem>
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
                  <FormItem>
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
                  <FormItem>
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
                  <FormItem>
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
              
              <div className="flex items-center justify-between">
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
            </CardContent>
          </Card>

          {/* Team Structure */}
          <Card data-testid="card-team-structure">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <Users className="h-5 w-5" data-testid="icon-team-structure" />
                <span>Team Structure</span>
              </CardTitle>
              <CardDescription>
                Tell us about your current team setup and organization
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Total Employees */}
                <FormField
                  control={form.control}
                  name="teamStructure.totalEmployees"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Total Employees (including yourself)</FormLabel>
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
                    <FormItem>
                      <FormLabel>Remote Work Arrangement</FormLabel>
                      <FormControl>
                        <div className="flex flex-wrap gap-2">
                          {TEAM_REMOTE_WORK_ARRANGEMENTS.map((arrangement) => (
                            <Button
                              key={arrangement}
                              type="button"
                              variant={field.value === arrangement ? "default" : "outline"}
                              size="sm"
                              className="h-auto p-2 text-xs capitalize"
                              disabled={readOnly}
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
                  <FormItem>
                    <FormLabel>Team Roles</FormLabel>
                    <FormControl>
                      <div className="flex flex-wrap gap-2">
                        {SAMPLE_ROLES.map((role) => {
                          const isSelected = field.value.includes(role);
                          return (
                            <Button
                              key={role}
                              type="button"
                              variant={isSelected ? "default" : "outline"}
                              size="sm"
                              className="h-auto p-2 text-xs"
                              disabled={readOnly}
                              onClick={() => handleTeamRoleToggle(role)}
                              data-testid={`button-role-${role.toLowerCase().replace(/\s+/g, '-')}`}
                            >
                              {role}
                              {isSelected && (
                                <X className="ml-1 h-3 w-3" data-testid={`icon-remove-role-${role.toLowerCase().replace(/\s+/g, '-')}`} />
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
                  <FormItem>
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

          {/* 12-Month Goals */}
          <Card data-testid="card-goals">
            <CardHeader>
              <CardTitle className="flex items-center space-x-2">
                <TrendingUp className="h-5 w-5" data-testid="icon-goals" />
                <span>12-Month Goals & Objectives</span>
              </CardTitle>
              <CardDescription>
                What are your main goals for the next 12 months?
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Suggested Goals */}
              <div>
                <FormLabel className="text-sm font-medium mb-2 block" data-testid="label-suggested-goals">
                  Suggested Goals for Your Business:
                </FormLabel>
                <div className="flex flex-wrap gap-2">
                  {SAMPLE_SUGGESTED_GOALS
                    .filter(goal => !goalFields.some(g => g.goal === goal))
                    .map((goal) => (
                    <Button
                      key={goal}
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => addSuggestedGoal(goal)}
                      disabled={isLoading || readOnly}
                      data-testid={`button-add-goal-${goal.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}
                    >
                      <Plus className="mr-1 h-3 w-3" data-testid={`icon-add-goal-${goal.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`} />
                      {goal}
                    </Button>
                  ))}
                </div>
              </div>
              
              {/* Added Goals */}
              {goalFields.length > 0 && (
                <div className="space-y-3">
                  <Separator />
                  <FormLabel className="text-sm font-medium" data-testid="label-selected-goals">
                    Your Selected Goals:
                  </FormLabel>
                  <div className="grid gap-3">
                    {goalFields.map((goal, index) => (
                      <div 
                        key={`goal-${index}-${goal.goal}`}
                        className="flex items-center justify-between p-3 border rounded-lg"
                        data-testid={`goal-item-${index}`}
                      >
                        <div className="flex items-center space-x-3">
                          <CheckCircle2 className="h-4 w-4 text-primary" data-testid={`icon-goal-check-${index}`} />
                          <span className="text-sm" data-testid={`text-goal-description-${index}`}>
                            {goal.goal}
                          </span>
                        </div>
                        <div className="flex items-center space-x-2">
                          <Badge variant="secondary" className="text-xs" data-testid={`badge-goal-category-${index}`}>
                            {goal.category}
                          </Badge>
                          <Badge variant="outline" className="text-xs" data-testid={`badge-goal-priority-${index}`}>
                            {goal.priority}
                          </Badge>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => removeGoal(index)}
                            disabled={isLoading || readOnly}
                            data-testid={`button-remove-goal-${index}`}
                          >
                            <X className="h-3 w-3" data-testid={`icon-remove-goal-${index}`} />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              
              <FormDescription data-testid="description-goals">
                Selected: {goalFields.length} goals
              </FormDescription>
            </CardContent>
          </Card>

          {/* Validation Summary */}
          {showValidation && (
            <Card className="border-muted" data-testid="card-validation-summary">
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium" data-testid="text-completion-title">
                      Operational Insights Completion
                    </p>
                    <p className="text-xs text-muted-foreground" data-testid="text-completion-description">
                      Complete all required sections to continue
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

export default Step3OperationalInsightsV2;