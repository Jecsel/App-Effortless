// Step 5: Summary Review component for 6-step shared analysis workflow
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
  FileText
} from 'lucide-react';

interface StepSummaryReviewProps {
  shareToken: string;
  workflowData: any;
  onDataChange: (data: any) => void;
  onNext: () => void;
  onBack: () => void;
}

export function StepSummaryReview({
  shareToken,
  workflowData,
  onDataChange,
  onNext,
  onBack,
}: StepSummaryReviewProps) {
  const step1Data = workflowData.step1 || {};
  const step2Data = workflowData.step2 || {};
  const step3Data = workflowData.step3 || {};
  const step4Data = workflowData.step4 || {};

  const handleContinueToConfirmation = () => {
    onDataChange({ reviewed: true, reviewedAt: new Date() });
    onNext();
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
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
                  {step4Data.coreObjectives.map((objective: string, index: number) => (
                    <div key={index} className="flex items-start gap-3 p-3 bg-white rounded-lg">
                      <div className="flex-shrink-0 w-6 h-6 rounded-full bg-blue-100 flex items-center justify-center text-xs font-semibold text-blue-600">
                        {index + 1}
                      </div>
                      <span className="text-sm text-gray-700">{objective}</span>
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
                  {step3Data.currentChallenges.slice(0, 2).map((challenge: string, index: number) => (
                    <li key={index} className="text-sm text-gray-700 line-clamp-1">
                      • {challenge}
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
                  {step3Data.goals12Months.slice(0, 2).map((goal: string, index: number) => (
                    <li key={index} className="text-sm text-gray-700 line-clamp-1">
                      • {goal}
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
            <FileText className="w-5 h-5" />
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

      {/* Navigation */}
      <div className="flex justify-between pt-6">
        <Button variant="outline" onClick={onBack}>
          Back to Objectives
        </Button>
        
        <Button 
          onClick={handleContinueToConfirmation}
          className="px-8 bg-green-600 hover:bg-green-700"
        >
          Confirm & Complete Analysis
        </Button>
      </div>
    </div>
  );
}