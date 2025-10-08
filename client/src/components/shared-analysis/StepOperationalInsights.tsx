// Step 3: Operational Insights component for 6-step shared analysis workflow
import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { FormLabel } from '@/components/ui/form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Slider } from '@/components/ui/slider';
import { Checkbox } from '@/components/ui/checkbox';
import { 
  Loader2, Plus, X, Target, Clock, Users, TrendingUp,
  AlertCircle, CheckCircle2, Building2, Briefcase, DollarSign,
  MessageSquare, Trophy, BarChart3, AlertTriangle, Activity,
  Sparkles
} from 'lucide-react';
import { operationalInsightsSchema, OperationalInsights } from '../../../../shared/types/sharedAnalysisWorkflow';
import { getScoreLevel } from '../../../../shared/types/operationalAnalysis';
import { cn } from '@/lib/utils';

interface StepOperationalInsightsProps {
  shareToken: string;
  meetingId?: number;
  initialData?: Partial<OperationalInsights>;
  standardizedData?: any;
  submissionData?: any;
  onDataChange: (data: Partial<OperationalInsights>) => void;
  onNext: () => void;
  onBack: () => void;
  onAiAnalyze?: () => void;
  isLoading?: boolean;
  aiSuggestions?: Partial<OperationalInsights>;
  isTransitioning?: boolean;
}

// Predefined challenge options
const CHALLENGE_OPTIONS = [
  { value: 'time_management', label: 'Time Management', category: 'operational' },
  { value: 'customer_communication', label: 'Customer Communication', category: 'customer' },
  { value: 'quote_response_time', label: 'Slow Quote Response Times', category: 'operational' },
  { value: 'project_delays', label: 'Project Delays', category: 'operational' },
  { value: 'staff_shortage', label: 'Staff Shortage', category: 'operational' },
  { value: 'technology_adoption', label: 'Technology Adoption', category: 'technology' },
  { value: 'revenue_growth', label: 'Revenue Growth', category: 'growth' },
  { value: 'cash_flow', label: 'Cash Flow Management', category: 'financial' },
  { value: 'quality_control', label: 'Quality Control', category: 'operational' },
  { value: 'customer_retention', label: 'Customer Retention', category: 'customer' },
  { value: 'scaling_operations', label: 'Scaling Operations', category: 'growth' },
  { value: 'competition', label: 'Competition', category: 'growth' },
  { value: 'marketing', label: 'Marketing & Lead Generation', category: 'growth' },
  { value: 'pricing_strategy', label: 'Pricing Strategy', category: 'financial' },
  { value: 'training_development', label: 'Training & Development', category: 'operational' },
];

// Rating field component
const RatingField = ({ 
  label, 
  value, 
  onChange, 
  icon, 
  description 
}: { 
  label: string; 
  value: number; 
  onChange: (value: number) => void;
  icon?: React.ReactNode;
  description?: string;
}) => {
  const level = getScoreLevel(value || 5);
  
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        {icon && <div className="text-muted-foreground">{icon}</div>}
        <FormLabel className="text-sm font-medium">{label}</FormLabel>
      </div>
      {description && (
        <p className="text-xs text-muted-foreground">{description}</p>
      )}
      <div className="flex items-center gap-4">
        <div className="flex-1">
          <Slider
            value={[value || 5]}
            onValueChange={([v]) => onChange(v)}
            min={1}
            max={10}
            step={1}
            className="flex-1"
            data-testid={`slider-${label.toLowerCase().replace(/\s+/g, '-')}`}
          />
          <div className="flex justify-between text-xs text-muted-foreground mt-1">
            <span>1 (Poor)</span>
            <span>5 (Average)</span>
            <span>10 (Excellent)</span>
          </div>
        </div>
        <div className="flex items-center gap-2 min-w-[100px]">
          <span className={cn("text-xl font-bold", level.color)}>
            {value || 5}
          </span>
          <Badge className={cn("text-xs", level.bgColor, level.color)} variant="secondary">
            {level.label}
          </Badge>
        </div>
      </div>
    </div>
  );
};

export function StepOperationalInsights({
  shareToken,
  meetingId,
  initialData,
  standardizedData,
  submissionData,
  onDataChange,
  onNext,
  onBack,
  onAiAnalyze,
  isLoading = false,
  aiSuggestions,
  isTransitioning = false
}: StepOperationalInsightsProps) {
  // State for all 14 fields
  const [currentChallenges, setCurrentChallenges] = useState<string[]>(() => {
    if (Array.isArray(initialData?.currentChallenges)) {
      return initialData.currentChallenges
        .map((item: any) => typeof item === 'string' ? item : item.challenge || '')
        .filter(c => c && c.trim() !== '');
    }
    return [];
  });
  
  // State for custom challenge input
  const [customChallengeInput, setCustomChallengeInput] = useState('');
  
  const [timeAllocation, setTimeAllocation] = useState({
    adminWork: initialData?.timeAllocation?.adminWork || 25,
    clientWork: initialData?.timeAllocation?.clientWork || 50,
    businessDevelopment: initialData?.timeAllocation?.businessDevelopment || 15,
    other: initialData?.timeAllocation?.other || 10,
  });
  
  const [fullTimeEmployees, setFullTimeEmployees] = useState<number>(
    initialData?.teamStructure?.totalEmployees || 1
  );
  
  const [teamStructureDescription, setTeamStructureDescription] = useState<string>(
    initialData?.teamStructure?.others || ''
  );
  
  const [ratings, setRatings] = useState({
    quoteResponse: 5,
    jobUpdate: 5,
    customerCommunication: 5,
    projectCompletion: 5,
    customerSatisfaction: 5,
    revenuePerformance: 5,
  });
  
  const [goals12Months, setGoals12Months] = useState<string[]>(() => {
    if (initialData?.goals12Months?.transcriptGoals) {
      return initialData.goals12Months.transcriptGoals;
    } else if (Array.isArray(initialData?.goals12Months)) {
      return initialData.goals12Months;
    }
    return [];
  });
  
  const [newGoal, setNewGoal] = useState('');

  // Time allocation validation
  const timeAllocationTotal = timeAllocation.adminWork + timeAllocation.clientWork + 
    timeAllocation.businessDevelopment + timeAllocation.other;
  const timeAllocationValid = timeAllocationTotal === 100;

  // Handle challenge selection
  const handleChallengeToggle = (challenge: string) => {
    setCurrentChallenges(prev => {
      if (prev.includes(challenge)) {
        return prev.filter(c => c !== challenge);
      }
      return [...prev, challenge];
    });
  };

  // Handle adding a custom challenge
  const handleAddCustomChallenge = () => {
    const trimmedChallenge = customChallengeInput.trim();
    if (!trimmedChallenge) return;
    
    // Check if challenge already exists (either custom or predefined)
    const alreadyExists = currentChallenges.includes(`custom:${trimmedChallenge}`) ||
                         currentChallenges.includes(trimmedChallenge) ||
                         CHALLENGE_OPTIONS.some(opt => opt.value === trimmedChallenge.toLowerCase().replace(/\s+/g, '_'));
    
    if (!alreadyExists) {
      setCurrentChallenges(prev => [...prev, `custom:${trimmedChallenge}`]);
      setCustomChallengeInput('');
    }
  };

  // Helper to determine if a challenge is custom
  const isCustomChallenge = (challenge: string) => challenge.startsWith('custom:');
  const getCustomChallengeLabel = (challenge: string) => challenge.replace('custom:', '');

  // Handle adding a goal
  const handleAddGoal = () => {
    if (newGoal.trim()) {
      setGoals12Months(prev => [...prev, newGoal.trim()]);
      setNewGoal('');
    }
  };

  // Handle removing a goal
  const handleRemoveGoal = (index: number) => {
    setGoals12Months(prev => prev.filter((_, i) => i !== index));
  };

  // Handle time allocation change with validation
  const handleTimeAllocationChange = (field: keyof typeof timeAllocation, value: number) => {
    const newValue = Math.min(100, Math.max(0, value));
    setTimeAllocation(prev => ({ ...prev, [field]: newValue }));
  };

  // Handle rating change
  const handleRatingChange = (field: keyof typeof ratings, value: number) => {
    setRatings(prev => ({ ...prev, [field]: value }));
  };
  
  // Auto-save data changes
  useEffect(() => {
    const formData: Partial<OperationalInsights> = {
      currentChallenges: currentChallenges.map(challenge => ({ 
        challenge: isCustomChallenge(challenge) ? getCustomChallengeLabel(challenge) : challenge, 
        source: 'inferred' as const 
      })),
      timeAllocation,
      teamStructure: {
        totalEmployees: fullTimeEmployees,
        others: teamStructureDescription,
      },
      busyImpact: {
        quoteResponseTimes: {
          current: `${10 - ratings.quoteResponse} days`, // Convert score to days (inverse)
          desired: '1-2 days',
          impactLevel: ratings.quoteResponse <= 3 ? 'high' : ratings.quoteResponse <= 6 ? 'medium' : 'low'
        },
        jobUpdateFrequency: {
          current: `Every ${10 - ratings.jobUpdate} days`,
          desired: 'Daily updates',
          communicationMethod: 'Email and SMS'
        },
        customerCommunication: {
          current: `${ratings.customerCommunication}/10 satisfaction`,
          challenges: ['Response time', 'Follow-up consistency'],
          preferredMethods: ['Phone', 'Email', 'Text']
        },
        missedOpportunities: {
          frequency: `${10 - ratings.projectCompletion} per month`,
          reasons: ['Busy schedule', 'Capacity constraints'],
          estimatedRevenueLoss: '$10,000-20,000'
        },
        overtimeWork: {
          hoursPerWeek: (10 - ratings.revenuePerformance) * 5, // Convert to hours
          frequency: ratings.revenuePerformance <= 5 ? 'daily' : 'weekly',
          impact: 'Work-life balance affected'
        }
      },
      goals12Months: {
        transcriptGoals: goals12Months,
      },
    };
    onDataChange(formData);
  }, [
    currentChallenges, 
    timeAllocation, 
    fullTimeEmployees, 
    teamStructureDescription,
    ratings,
    goals12Months,
    onDataChange
  ]);

  const handleNext = () => {
    if (!timeAllocationValid) {
      alert('Time allocation must sum to 100%. Please adjust the percentages.');
      return;
    }
    if (currentChallenges.length === 0) {
      alert('Please select at least one current challenge.');
      return;
    }
    onNext();
  };

  // Return the UI component
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold">Operational Insights</h2>
        <p className="text-muted-foreground">
          Help us understand your current operations, challenges, and goals
        </p>
      </div>

      {/* 1. Current Challenges */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-orange-600" />
            Current Challenges
          </CardTitle>
          <CardDescription>
            Select all challenges your business is currently facing
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {CHALLENGE_OPTIONS.map(option => (
              <div key={option.value} className="flex items-center space-x-2">
                <Checkbox
                  id={option.value}
                  checked={currentChallenges.includes(option.value)}
                  onCheckedChange={() => handleChallengeToggle(option.value)}
                  data-testid={`checkbox-challenge-${option.value}`}
                />
                <label
                  htmlFor={option.value}
                  className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer"
                >
                  {option.label}
                </label>
              </div>
            ))}
          </div>
          
          {/* Custom challenges display */}
          {currentChallenges.filter(isCustomChallenge).length > 0 && (
            <div className="flex flex-wrap gap-2 pt-2 border-t">
              {currentChallenges.filter(isCustomChallenge).map((challenge) => (
                <Badge key={challenge} variant="secondary" className="flex items-center gap-1">
                  {getCustomChallengeLabel(challenge)}
                  <X
                    className="w-3 h-3 cursor-pointer hover:text-destructive"
                    onClick={() => setCurrentChallenges(prev => prev.filter(c => c !== challenge))}
                  />
                </Badge>
              ))}
            </div>
          )}
          
          {/* Custom challenge input field - always visible */}
          <div className="flex gap-2 pt-2">
            <Input
              type="text"
              placeholder="e.g., Staff retention issues, Cash flow challenges..."
              value={customChallengeInput}
              onChange={(e) => setCustomChallengeInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleAddCustomChallenge();
                }
              }}
              disabled={isLoading}
              className="flex-1"
              data-testid="input-custom-challenge"
            />
            <Button
              type="button"
              onClick={handleAddCustomChallenge}
              disabled={isLoading || !customChallengeInput.trim()}
              size="sm"
              className="px-4"
              data-testid="button-add-custom-challenge"
            >
              <Plus className="w-4 h-4 mr-1" />
              Add
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* 2-5. Time Allocation */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Clock className="h-5 w-5 text-blue-600" />
            Time Allocation
          </CardTitle>
          <CardDescription>
            How is your work time currently distributed? (Must sum to 100%)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <FormLabel>Admin Work (%)</FormLabel>
              <Input
                type="number"
                value={timeAllocation.adminWork}
                onChange={(e) => handleTimeAllocationChange('adminWork', parseInt(e.target.value) || 0)}
                min={0}
                max={100}
                data-testid="input-admin-work"
              />
            </div>
            <div className="space-y-2">
              <FormLabel>Client Work (%)</FormLabel>
              <Input
                type="number"
                value={timeAllocation.clientWork}
                onChange={(e) => handleTimeAllocationChange('clientWork', parseInt(e.target.value) || 0)}
                min={0}
                max={100}
                data-testid="input-client-work"
              />
            </div>
            <div className="space-y-2">
              <FormLabel>Business Development (%)</FormLabel>
              <Input
                type="number"
                value={timeAllocation.businessDevelopment}
                onChange={(e) => handleTimeAllocationChange('businessDevelopment', parseInt(e.target.value) || 0)}
                min={0}
                max={100}
                data-testid="input-business-development"
              />
            </div>
            <div className="space-y-2">
              <FormLabel>Other (%)</FormLabel>
              <Input
                type="number"
                value={timeAllocation.other}
                onChange={(e) => handleTimeAllocationChange('other', parseInt(e.target.value) || 0)}
                min={0}
                max={100}
                data-testid="input-other-work"
              />
            </div>
          </div>
          <div className="p-3 rounded-lg bg-muted">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium">Total:</span>
              <span className={cn(
                "font-bold",
                timeAllocationValid ? "text-green-600" : "text-red-600"
              )}>
                {timeAllocationTotal}%
              </span>
            </div>
            {!timeAllocationValid && (
              <p className="text-xs text-red-600 mt-1">
                Must sum to 100%. Please adjust the percentages.
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 6-7. Team Structure */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5 text-purple-600" />
            Team Structure
          </CardTitle>
          <CardDescription>
            Tell us about your team
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <FormLabel>Full-Time Employees</FormLabel>
            <Input
              type="number"
              value={fullTimeEmployees}
              onChange={(e) => setFullTimeEmployees(parseInt(e.target.value) || 1)}
              min={1}
              data-testid="input-full-time-employees"
            />
          </div>
          <div className="space-y-2">
            <FormLabel>Team Structure Description</FormLabel>
            <Textarea
              value={teamStructureDescription}
              onChange={(e) => setTeamStructureDescription(e.target.value)}
              placeholder="Describe your team structure, roles, and responsibilities..."
              rows={3}
              data-testid="textarea-team-structure"
            />
          </div>
        </CardContent>
      </Card>

      {/* 8-13. Performance Ratings */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-green-600" />
            Performance Ratings
          </CardTitle>
          <CardDescription>
            Rate your current performance in these areas (1-10 scale)
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <RatingField
            label="Quote Response Time"
            value={ratings.quoteResponse}
            onChange={(v) => handleRatingChange('quoteResponse', v)}
            icon={<Clock className="h-4 w-4" />}
            description="How quickly do you respond to quote requests?"
          />
          <RatingField
            label="Job Update Frequency"
            value={ratings.jobUpdate}
            onChange={(v) => handleRatingChange('jobUpdate', v)}
            icon={<Activity className="h-4 w-4" />}
            description="How frequently do you update clients on job progress?"
          />
          <RatingField
            label="Customer Communication"
            value={ratings.customerCommunication}
            onChange={(v) => handleRatingChange('customerCommunication', v)}
            icon={<MessageSquare className="h-4 w-4" />}
            description="Quality of your customer communication"
          />
          <RatingField
            label="Project Completion Time"
            value={ratings.projectCompletion}
            onChange={(v) => handleRatingChange('projectCompletion', v)}
            icon={<CheckCircle2 className="h-4 w-4" />}
            description="How well do you meet project deadlines?"
          />
          <RatingField
            label="Customer Satisfaction"
            value={ratings.customerSatisfaction}
            onChange={(v) => handleRatingChange('customerSatisfaction', v)}
            icon={<Trophy className="h-4 w-4" />}
            description="Overall customer satisfaction level"
          />
          <RatingField
            label="Revenue Performance"
            value={ratings.revenuePerformance}
            onChange={(v) => handleRatingChange('revenuePerformance', v)}
            icon={<DollarSign className="h-4 w-4" />}
            description="How well are you meeting revenue targets?"
          />
        </CardContent>
      </Card>

      {/* 14. 12-Month Goals */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5 text-indigo-600" />
            12-Month Goals
          </CardTitle>
          <CardDescription>
            What are your key business goals for the next 12 months?
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex gap-2">
            <Input
              value={newGoal}
              onChange={(e) => setNewGoal(e.target.value)}
              placeholder="Enter a goal..."
              onKeyPress={(e) => e.key === 'Enter' && handleAddGoal()}
              data-testid="input-new-goal"
            />
            <Button
              onClick={handleAddGoal}
              disabled={!newGoal.trim()}
              data-testid="button-add-goal"
            >
              <Plus className="h-4 w-4 mr-1" />
              Add
            </Button>
          </div>
          {goals12Months.length > 0 && (
            <div className="space-y-2">
              {goals12Months.map((goal, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between p-3 rounded-lg bg-muted"
                  data-testid={`goal-item-${index}`}
                >
                  <span className="text-sm">{goal}</span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemoveGoal(index)}
                    data-testid={`button-remove-goal-${index}`}
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Navigation */}
      <div className="flex justify-between">
        <Button
          variant="outline"
          onClick={onBack}
          disabled={isLoading || isTransitioning}
          data-testid="button-back"
        >
          Back
        </Button>
        <div className="flex gap-2">
          {onAiAnalyze && (
            <Button
              variant="outline"
              onClick={onAiAnalyze}
              disabled={isLoading || isTransitioning}
              data-testid="button-ai-analyze"
            >
              <Sparkles className="h-4 w-4 mr-2" />
              AI Analyze
            </Button>
          )}
          <Button
            onClick={handleNext}
            disabled={isLoading || isTransitioning || !timeAllocationValid || currentChallenges.length === 0}
            data-testid="button-next"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                Processing...
              </>
            ) : (
              'Next'
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}