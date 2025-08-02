// Final Step: Combined Summary Review & Thank You component for 5-step shared analysis workflow
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { 
  Building, 
  Target, 
  CheckSquare, 
  Clock,
  Users,
  TrendingUp,
  AlertCircle,
  CheckCircle,
  Loader2
} from 'lucide-react';

interface StepFinalReviewProps {
  shareToken: string;
  workflowData: any;
  onDataChange: (data: any) => void;
  onComplete: () => void;
  onBack: () => void;
  isCompleting?: boolean;
}

export function StepFinalReview({
  shareToken,
  workflowData,
  onDataChange,
  onComplete,
  onBack,
  isCompleting = false
}: StepFinalReviewProps) {
  // Debug logging to identify the issue
  console.log('🔍 StepFinalReview props:', {
    shareToken,
    shareTokenType: typeof shareToken,
    shareTokenValue: shareToken,
    workflowData,
    onDataChange,
    onComplete,
    onBack,
    isCompleting
  });

  const step1Data = workflowData.step1 || {};
  const step2Data = workflowData.step2 || {};
  const step3Data = workflowData.step3 || {};
  const step4Data = workflowData.step4 || {};

  const completionPercentage = Math.round(
    (Object.keys({ ...step1Data, ...step2Data, ...step3Data, ...step4Data }).length / 25) * 100
  );

  const analysisStats = {
    challenges: step3Data.currentChallenges?.length || 0,
    goals: step3Data.goals12Months?.length || 0,
    objectives: step4Data.coreObjectives?.length || 0,
    tasks: step4Data.keyTasks?.length || 0,
    estimatedHours: step4Data.keyTasks?.reduce((sum: number, task: any) => sum + (task.estimatedHours || 0), 0) || 0
  };

  const handleCompleteAnalysis = () => {
    onDataChange({ reviewed: true, reviewedAt: new Date() });
    onComplete();
    // Redirect to tradieva.com.au after completion
    window.location.href = 'http://tradieva.com.au/';
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold text-gray-900">Summary Review</h2>
        <p className="text-gray-600">
          Review your role objectives and business analysis summary below.
        </p>
      </div>

      {/* Role Objectives Summary - Primary Focus */}
      <Card className="border-2 border-blue-200 bg-blue-50/30">
        <CardHeader>
          <CardTitle className="text-xl flex items-center gap-2">
            <Target className="w-6 h-6 text-blue-600" />
            Core Role Objectives & Tasks
          </CardTitle>
          <CardDescription>
            Your strategic objectives and key tasks based on the analysis
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
            <div className="text-center p-4 bg-white rounded-lg shadow-sm">
              <div className="text-3xl font-bold text-blue-600">
                {step4Data.coreObjectives?.length || 0}
              </div>
              <div className="text-sm text-gray-600 font-medium">Core Objectives</div>
            </div>
            <div className="text-center p-4 bg-white rounded-lg shadow-sm">
              <div className="text-3xl font-bold text-green-600">
                {step4Data.keyTasks?.length || 0}
              </div>
              <div className="text-sm text-gray-600 font-medium">Key Tasks</div>
            </div>
            <div className="text-center p-4 bg-white rounded-lg shadow-sm">
              <div className="text-3xl font-bold text-purple-600">
                {step4Data.keyTasks?.reduce((sum: number, task: any) => sum + (task.estimatedHours || 0), 0) || 0}h
              </div>
              <div className="text-sm text-gray-600 font-medium">Total Hours</div>
            </div>
          </div>

          {step4Data.coreObjectives?.length > 0 && (
            <div className="space-y-4">
              <div>
                <h4 className="font-semibold text-base mb-3 text-gray-700">Core Objectives:</h4>
                <div className="space-y-2">
                  {step4Data.coreObjectives.map((objective: any, index: number) => (
                    <div key={index} className="flex items-start gap-3 p-3 bg-white rounded-lg">
                      <div className="flex-shrink-0 w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center text-xs font-semibold text-blue-600">
                        {index + 1}
                      </div>
                      <span className="text-sm text-gray-700">
                        {typeof objective === 'string' ? objective : objective.objective || objective}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {step4Data.keyTasks?.length > 0 && (
                <div className="mt-6">
                  <h4 className="font-semibold text-base mb-3 text-gray-700">Key Tasks:</h4>
                  <div className="space-y-2">
                    {step4Data.keyTasks.map((task: any, index: number) => (
                      <div key={index} className="p-3 bg-white rounded-lg">
                        <div className="flex items-start justify-between">
                          <div className="flex items-start gap-3 flex-1">
                            <CheckSquare className="w-4 h-4 text-green-500 mt-0.5" />
                            <div className="flex-1">
                              <div className="font-medium text-sm text-gray-800">{task.title}</div>
                              <div className="text-xs text-gray-600 mt-1">{task.description}</div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 ml-4">
                            <Badge 
                              variant={task.priority === 'high' ? 'destructive' : task.priority === 'medium' ? 'default' : 'secondary'}
                              className="text-xs"
                            >
                              {task.priority}
                            </Badge>
                            {task.estimatedHours && (
                              <span className="text-xs text-gray-500 flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {task.estimatedHours}h
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Business Overview Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <Building className="w-5 h-5" />
            Business Overview
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h4 className="text-sm font-medium text-gray-500 mb-2">Business Profile</h4>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <Badge variant="secondary">{step2Data.industryType || 'Not specified'}</Badge>
                  {step2Data.businessRunningLength && (
                    <span className="text-sm text-gray-600">• {step2Data.businessRunningLength}</span>
                  )}
                </div>
                {step2Data.businessDescription && (
                  <p className="text-sm text-gray-700 line-clamp-2">
                    {step2Data.businessDescription}
                  </p>
                )}
              </div>
            </div>
            <div>
              <h4 className="text-sm font-medium text-gray-500 mb-2">Team & Clients</h4>
              <div className="space-y-2">
                {step3Data.teamStructure && (
                  <div className="flex items-center gap-2 text-sm text-gray-700">
                    <Users className="w-4 h-4 text-gray-400" />
                    <span>{step3Data.teamStructure.totalEmployees || 1} employees</span>
                    {step3Data.teamStructure.contractors > 0 && (
                      <span>• {step3Data.teamStructure.contractors} contractors</span>
                    )}
                  </div>
                )}
                {step2Data.primaryClientTypes?.length > 0 && (
                  <div className="flex flex-wrap gap-1">
                    {step2Data.primaryClientTypes.slice(0, 3).map((client: string, index: number) => (
                      <Badge key={index} variant="outline" className="text-xs">{client}</Badge>
                    ))}
                    {step2Data.primaryClientTypes.length > 3 && (
                      <Badge variant="outline" className="text-xs">+{step2Data.primaryClientTypes.length - 3}</Badge>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
          
          {/* Company Values */}
          {step2Data.coreCompanyValues?.length > 0 && (
            <div className="mt-6 col-span-2">
              <h4 className="text-sm font-medium text-gray-500 mb-3">Company Values</h4>
              <div className="bg-gray-50 rounded-lg p-4 space-y-2">
                {step2Data.coreCompanyValues.map((value: string, index: number) => (
                  <div key={index} className="flex items-start gap-3">
                    <div className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1.5 flex-shrink-0" />
                    <p className="text-sm text-gray-700">{value}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Operational Insights Summary */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <TrendingUp className="w-5 h-5" />
            Operational Insights
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h4 className="text-sm font-medium text-gray-500 mb-2 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-orange-500" />
                Key Challenges
              </h4>
              {step3Data.currentChallenges?.length > 0 ? (
                <ul className="space-y-1">
                  {step3Data.currentChallenges.slice(0, 2).map((challenge: any, index: number) => (
                    <li key={index} className="text-sm text-gray-700 line-clamp-1">
                      • {typeof challenge === 'string' ? challenge : challenge.challenge || challenge}
                    </li>
                  ))}
                  {step3Data.currentChallenges.length > 2 && (
                    <li className="text-sm text-gray-500 italic">
                      +{step3Data.currentChallenges.length - 2} more challenges
                    </li>
                  )}
                </ul>
              ) : (
                <p className="text-sm text-gray-500 italic">No challenges identified</p>
              )}
            </div>
            
            <div>
              <h4 className="text-sm font-medium text-gray-500 mb-2 flex items-center gap-2">
                <Target className="w-4 h-4 text-green-500" />
                12-Month Goals
              </h4>
              {step3Data.goals12Months?.length > 0 ? (
                <ul className="space-y-1">
                  {step3Data.goals12Months.slice(0, 2).map((goal: any, index: number) => (
                    <li key={index} className="text-sm text-gray-700 line-clamp-1">
                      • {typeof goal === 'string' ? goal : goal.goal || goal}
                    </li>
                  ))}
                  {step3Data.goals12Months.length > 2 && (
                    <li className="text-sm text-gray-500 italic">
                      +{step3Data.goals12Months.length - 2} more goals
                    </li>
                  )}
                </ul>
              ) : (
                <p className="text-sm text-gray-500 italic">No goals defined</p>
              )}
            </div>
          </div>
        </CardContent>
      </Card>



      {/* Analysis Summary */}
      <Card className="bg-gray-50/50">
        <CardHeader>
          <CardTitle className="text-lg flex items-center gap-2">
            <CheckCircle className="w-5 h-5" />
            Analysis Summary
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600">Contact Person</span>
              <span className="text-sm font-medium">{step1Data.fullName || 'Not provided'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600">Role</span>
              <span className="text-sm font-medium">{step1Data.role || 'Not specified'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600">Industry</span>
              <Badge variant="secondary">{step2Data.industryType || 'Not specified'}</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-600">Analysis Date</span>
              <span className="text-sm font-medium">{new Date().toLocaleDateString()}</span>
            </div>
          </div>
        </CardContent>
      </Card>

      <Separator />

      {/* Thank You Section */}
      <Card>
        <CardContent className="pt-6">
          <div className="text-center space-y-4">
            <h3 className="text-xl font-semibold text-gray-900">
              Thank You, {step1Data.fullName || 'Valued Client'}!
            </h3>
            <p className="text-gray-600 max-w-2xl mx-auto">
              We appreciate the time you've invested in this comprehensive analysis. Your detailed responses 
              will help us create a tailored strategy that addresses your specific challenges and goals.
            </p>
            
            <div className="flex items-center justify-center gap-2 text-sm text-gray-500">
              <Users className="w-4 h-4" />
              <span>Industry: {step2Data.industryType || 'Business'}</span>
              <span>•</span>
              <Target className="w-4 h-4" />
              <span>{analysisStats.objectives} objectives defined</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Next Steps */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">What Happens Next?</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex items-start gap-4 p-4 bg-blue-50 rounded-lg">
              <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                <span className="text-blue-600 font-semibold">1</span>
              </div>
              <div>
                <h4 className="font-medium text-blue-900">Analysis Review</h4>
                <p className="text-sm text-blue-700">
                  Our team will review your analysis and prepare personalized recommendations.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 p-4 bg-green-50 rounded-lg">
              <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
                <span className="text-green-600 font-semibold">2</span>
              </div>
              <div>
                <h4 className="font-medium text-green-900">Strategy Session</h4>
                <p className="text-sm text-green-700">
                  We'll schedule a follow-up meeting to discuss your implementation strategy.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-4 p-4 bg-purple-50 rounded-lg">
              <div className="w-8 h-8 bg-purple-100 rounded-full flex items-center justify-center">
                <span className="text-purple-600 font-semibold">3</span>
              </div>
              <div>
                <h4 className="font-medium text-purple-900">Implementation Support</h4>
                <p className="text-sm text-purple-700">
                  Get ongoing support as you implement the recommended solutions.
                </p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Final Action */}
      <div className="flex justify-between pt-6 border-t">
        <Button variant="outline" onClick={onBack}>
          Back to Objectives
        </Button>
        
        <Button 
          onClick={handleCompleteAnalysis}
          disabled={isCompleting}
          className="px-8 bg-green-600 hover:bg-green-700"
        >
          {isCompleting ? (
            <Loader2 className="w-4 h-4 animate-spin mr-2" />
          ) : (
            <CheckCircle className="w-4 h-4 mr-2" />
          )}
          Close
        </Button>
      </div>
    </div>
  );
}