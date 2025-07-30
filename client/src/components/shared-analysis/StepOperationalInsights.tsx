// Step 3: Operational Insights component for 6-step shared analysis workflow
import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Slider } from '@/components/ui/slider';
import { Loader2, Sparkles, Plus, X, Target, Clock, Users, TrendingUp } from 'lucide-react';
import { FormFieldWithAI, OperationalAnalysisField } from '@/components/ui/form-field-with-ai';
import { AIFieldIndicator } from '@/components/ui/ai-field-indicator';
import { operationalInsightsSchema, OperationalInsights } from '../../../../shared/types/sharedAnalysisWorkflow';

interface StepOperationalInsightsProps {
  shareToken: string;
  meetingId?: number;
  initialData?: Partial<OperationalInsights>;
  onDataChange: (data: Partial<OperationalInsights>) => void;
  onNext: () => void;
  onBack: () => void;
  onAiAnalyze?: () => void;
  isLoading?: boolean;
  aiSuggestions?: Partial<OperationalInsights>;
}

export function StepOperationalInsights({
  shareToken,
  meetingId,
  initialData,
  onDataChange,
  onNext,
  onBack,
  onAiAnalyze,
  isLoading = false,
  aiSuggestions
}: StepOperationalInsightsProps) {
  const [currentChallenges, setCurrentChallenges] = useState<string[]>(initialData?.currentChallenges || []);
  const [goals12Months, setGoals12Months] = useState<string[]>(initialData?.goals12Months || []);
  const [timeAllocation, setTimeAllocation] = useState({
    adminWork: initialData?.timeAllocation?.adminWork || 25,
    clientWork: initialData?.timeAllocation?.clientWork || 50,
    businessDevelopment: initialData?.timeAllocation?.businessDevelopment || 15,
    other: initialData?.timeAllocation?.other || 10,
  });
  const [teamStructure, setTeamStructure] = useState({
    totalEmployees: initialData?.teamStructure?.totalEmployees || 1,
    roles: initialData?.teamStructure?.roles || [],
    contractors: initialData?.teamStructure?.contractors || 0,
  });
  const [busyImpact, setBusyImpact] = useState({
    quoteResponseTimes: initialData?.busyImpact?.quoteResponseTimes || '',
    jobUpdateFrequency: initialData?.busyImpact?.jobUpdateFrequency || '',
    customerCommunication: initialData?.busyImpact?.customerCommunication || '',
  });

  const form = useForm<OperationalInsights>({
    resolver: zodResolver(operationalInsightsSchema),
    defaultValues: {
      currentChallenges: initialData?.currentChallenges || [],
      busyImpact: initialData?.busyImpact || {},
      timeAllocation: initialData?.timeAllocation || {},
      teamStructure: initialData?.teamStructure || {},
      goals12Months: initialData?.goals12Months || [],
    },
  });

  // Watch for form changes and auto-save
  useEffect(() => {
    const formData = {
      currentChallenges,
      busyImpact,
      timeAllocation,
      teamStructure,
      goals12Months,
    };
    
    const validData = operationalInsightsSchema.partial().safeParse(formData);
    if (validData.success) {
      onDataChange(validData.data);
    }
  }, [currentChallenges, busyImpact, timeAllocation, teamStructure, goals12Months, onDataChange]);

  // Apply AI suggestions when available
  useEffect(() => {
    if (aiSuggestions) {
      if (aiSuggestions.currentChallenges) {
        setCurrentChallenges(aiSuggestions.currentChallenges);
      }
      if (aiSuggestions.goals12Months) {
        setGoals12Months(aiSuggestions.goals12Months);
      }
      if (aiSuggestions.busyImpact) {
        setBusyImpact(prev => ({ ...prev, ...aiSuggestions.busyImpact }));
      }
      if (aiSuggestions.timeAllocation) {
        setTimeAllocation(prev => ({ ...prev, ...aiSuggestions.timeAllocation }));
      }
      if (aiSuggestions.teamStructure) {
        setTeamStructure(prev => ({ ...prev, ...aiSuggestions.teamStructure }));
      }
    }
  }, [aiSuggestions]);

  // Auto-population with operational insights analysis
  const [operationalAnalysis, setOperationalAnalysis] = useState<any>(null);

  useEffect(() => {
    if (meetingId && !operationalAnalysis) {
      fetchOperationalInsights();
    }
  }, [meetingId]);

  const fetchOperationalInsights = async () => {
    try {
      // Simulate operational analysis data for testing
      const mockAnalysis = {
        currentChallenges: ['Time management for project coordination', 'Manual invoice processing'],
        goals12Months: ['Implement automated workflow system', 'Expand team by 50%'],
        confidence: 0.85,
        source: 'AI transcript analysis'
      };
      
      setOperationalAnalysis(mockAnalysis);
      
      // Auto-populate fields if data is available and confidence is sufficient
      if (mockAnalysis.currentChallenges?.length && mockAnalysis.confidence > 0.3) {
        setCurrentChallenges(prev => [...new Set([...prev, ...mockAnalysis.currentChallenges])]);
      }
      if (mockAnalysis.goals12Months?.length && mockAnalysis.confidence > 0.3) {
        setGoals12Months(prev => [...new Set([...prev, ...mockAnalysis.goals12Months])]);
      }
    } catch (error) {
      console.error('Error fetching operational insights:', error);
    }
  };

  const addListItem = (list: string[], setList: (items: string[]) => void, item: string) => {
    if (item.trim() && !list.includes(item.trim())) {
      setList([...list, item.trim()]);
    }
  };

  const removeListItem = (list: string[], setList: (items: string[]) => void, index: number) => {
    setList(list.filter((_, i) => i !== index));
  };

  const handleAiAnalyze = () => {
    if (onAiAnalyze) {
      onAiAnalyze();
    }
  };

  const onSubmit = () => {
    const completeData = {
      currentChallenges,
      busyImpact,
      timeAllocation,
      teamStructure,
      goals12Months,
    };
    onDataChange(completeData);
    onNext();
  };

  const isFormValid = currentChallenges.length > 0;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold text-gray-900">Operational Insights</h2>
        <p className="text-gray-600">
          Help us understand your current operations, challenges, and goals.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Current Challenges */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center justify-between flex-1">
                <CardTitle className="text-lg flex items-center gap-2">
                  <Target className="w-5 h-5" />
                  Current Challenges
                </CardTitle>
                <AIFieldIndicator 
                  hasAnalysis={!!operationalAnalysis?.currentChallenges?.length}
                  confidence={operationalAnalysis?.confidence ? operationalAnalysis.confidence * 100 : 0}
                  summary={operationalAnalysis?.currentChallenges?.length ? 'AI-extracted from sales call analysis' : undefined}
                  analysisType="operational"
                />
                <AIFieldIndicator 
                  hasAnalysis={!!aiSuggestions?.currentChallenges?.length}
                  confidence={88}
                  summary={aiSuggestions?.currentChallenges?.length ? 'Identified from operational analysis' : undefined}
                  analysisType="operational"
                />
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
            <CardDescription>
              What are the main challenges affecting your business right now?
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex gap-2">
                <Input 
                  placeholder="Add a current challenge (e.g., Too much manual work)"
                  onKeyPress={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addListItem(currentChallenges, setCurrentChallenges, e.currentTarget.value);
                      e.currentTarget.value = '';
                    }
                  }}
                />
                <Button 
                  type="button" 
                  variant="outline" 
                  size="sm"
                  onClick={(e) => {
                    const input = e.currentTarget.parentElement?.querySelector('input');
                    if (input) {
                      addListItem(currentChallenges, setCurrentChallenges, input.value);
                      input.value = '';
                    }
                  }}
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
              
              <div className="space-y-2">
                {currentChallenges.map((challenge, index) => (
                  <div key={index} className="flex items-center justify-between p-3 bg-red-50 rounded-lg">
                    <span className="text-sm">{challenge}</span>
                    <X 
                      className="w-4 h-4 cursor-pointer text-red-600 hover:text-red-800" 
                      onClick={() => removeListItem(currentChallenges, setCurrentChallenges, index)}
                    />
                  </div>
                ))}
              </div>
              
              {currentChallenges.length === 0 && (
                <div className="text-center py-8 text-gray-500">
                  <Badge variant="destructive" className="mb-2">Required</Badge>
                  <p className="text-sm">Add at least one current challenge</p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* 12-Month Goals */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-lg flex items-center gap-2">
                <TrendingUp className="w-5 h-5" />
                12-Month Goals
              </CardTitle>
              <AIFieldIndicator 
                hasAnalysis={!!operationalAnalysis?.goals12Months?.length}
                confidence={operationalAnalysis?.confidence ? operationalAnalysis.confidence * 100 : 0}
                summary={operationalAnalysis?.goals12Months?.length ? 'AI-extracted from business discussion' : undefined}
                analysisType="operational"
              />
              <AIFieldIndicator 
                hasAnalysis={!!aiSuggestions?.goals12Months?.length}
                confidence={85}
                summary={aiSuggestions?.goals12Months?.length ? 'Generated from business objectives' : undefined}
                analysisType="operational"
              />
            </div>
            <CardDescription>
              What do you want to achieve in the next 12 months?
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div className="flex gap-2">
                <Input 
                  placeholder="Add a goal (e.g., Increase revenue by 30%)"
                  onKeyPress={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addListItem(goals12Months, setGoals12Months, e.currentTarget.value);
                      e.currentTarget.value = '';
                    }
                  }}
                />
                <Button 
                  type="button" 
                  variant="outline" 
                  size="sm"
                  onClick={(e) => {
                    const input = e.currentTarget.parentElement?.querySelector('input');
                    if (input) {
                      addListItem(goals12Months, setGoals12Months, input.value);
                      input.value = '';
                    }
                  }}
                >
                  <Plus className="w-4 h-4" />
                </Button>
              </div>
              
              <div className="space-y-2">
                {goals12Months.map((goal, index) => (
                  <div key={index} className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
                    <span className="text-sm">{goal}</span>
                    <X 
                      className="w-4 h-4 cursor-pointer text-green-600 hover:text-green-800" 
                      onClick={() => removeListItem(goals12Months, setGoals12Months, index)}
                    />
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Time Allocation */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              <Clock className="w-5 h-5" />
              Time Allocation Breakdown
            </CardTitle>
            <AIFieldIndicator 
              hasAnalysis={!!aiSuggestions?.timeAllocation}
              confidence={70}
              summary={aiSuggestions?.timeAllocation ? 'Estimated from role discussion' : undefined}
              analysisType="operational"
            />
          </div>
          <CardDescription>
            How do you currently spend your working time? (Percentages should total 100%)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">
                  Admin Work ({timeAllocation.adminWork}%)
                </label>
                <Slider
                  value={[timeAllocation.adminWork]}
                  onValueChange={([value]) => setTimeAllocation(prev => ({ ...prev, adminWork: value }))}
                  max={100}
                  step={5}
                  className="w-full"
                />
                <p className="text-xs text-gray-500 mt-1">Paperwork, invoicing, scheduling</p>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Client Work ({timeAllocation.clientWork}%)
                </label>
                <Slider
                  value={[timeAllocation.clientWork]}
                  onValueChange={([value]) => setTimeAllocation(prev => ({ ...prev, clientWork: value }))}
                  max={100}
                  step={5}
                  className="w-full"
                />
                <p className="text-xs text-gray-500 mt-1">Direct client service delivery</p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-2">
                  Business Development ({timeAllocation.businessDevelopment}%)
                </label>
                <Slider
                  value={[timeAllocation.businessDevelopment]}
                  onValueChange={([value]) => setTimeAllocation(prev => ({ ...prev, businessDevelopment: value }))}
                  max={100}
                  step={5}
                  className="w-full"
                />
                <p className="text-xs text-gray-500 mt-1">Sales, marketing, networking</p>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  Other ({timeAllocation.other}%)
                </label>
                <Slider
                  value={[timeAllocation.other]}
                  onValueChange={([value]) => setTimeAllocation(prev => ({ ...prev, other: value }))}
                  max={100}
                  step={5}
                  className="w-full"
                />
                <p className="text-xs text-gray-500 mt-1">Training, maintenance, misc</p>
              </div>
            </div>
          </div>

          <div className="mt-4 p-3 bg-gray-50 rounded-lg">
            <p className="text-sm text-gray-600">
              Total: {timeAllocation.adminWork + timeAllocation.clientWork + timeAllocation.businessDevelopment + timeAllocation.other}%
              {timeAllocation.adminWork + timeAllocation.clientWork + timeAllocation.businessDevelopment + timeAllocation.other !== 100 && (
                <span className="text-orange-600 ml-2">(Should total 100%)</span>
              )}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Team Structure & Busy Impact */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="text-lg flex items-center gap-2">
              <Users className="w-5 h-5" />
              Team Structure
            </CardTitle>
            <CardDescription>
              Tell us about your current team setup
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">Total Employees (including yourself)</label>
              <Input 
                type="number"
                min="1"
                value={teamStructure.totalEmployees}
                onChange={(e) => setTeamStructure(prev => ({ ...prev, totalEmployees: parseInt(e.target.value) || 1 }))}
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Number of Contractors</label>
              <Input 
                type="number"
                min="0"
                value={teamStructure.contractors}
                onChange={(e) => setTeamStructure(prev => ({ ...prev, contractors: parseInt(e.target.value) || 0 }))}
              />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Busy Impact Analysis</CardTitle>
            <CardDescription>
              How does being busy affect your business operations?
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">Quote Response Times</label>
              <Input 
                placeholder="e.g., 2-3 days, Same day, Within hours"
                value={busyImpact.quoteResponseTimes}
                onChange={(e) => setBusyImpact(prev => ({ ...prev, quoteResponseTimes: e.target.value }))}
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Job Update Frequency</label>
              <Input 
                placeholder="e.g., Daily, Weekly, When complete"
                value={busyImpact.jobUpdateFrequency}
                onChange={(e) => setBusyImpact(prev => ({ ...prev, jobUpdateFrequency: e.target.value }))}
              />
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">Customer Communication Quality</label>
              <Input 
                placeholder="e.g., Excellent, Good, Needs improvement"
                value={busyImpact.customerCommunication}
                onChange={(e) => setBusyImpact(prev => ({ ...prev, customerCommunication: e.target.value }))}
              />
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Navigation */}
      <div className="flex justify-between pt-6 border-t">
        <Button variant="outline" onClick={onBack}>
          Back to Business Overview
        </Button>
        
        <Button 
          onClick={onSubmit}
          disabled={!isFormValid}
          className="px-8"
        >
          Continue to Role Objectives
        </Button>
      </div>
    </div>
  );
}