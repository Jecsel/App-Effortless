// Step 5: Summary Review component for 6-step shared analysis workflow
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { 
  User, 
  Building, 
  Target, 
  CheckSquare, 
  Clock, 
  Phone, 
  Mail, 
  Globe,
  Users,
  TrendingUp,
  AlertCircle,
  Edit3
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
  const [isEditing, setIsEditing] = useState<string | null>(null);

  const step1Data = workflowData.step1 || {};
  const step2Data = workflowData.step2 || {};
  const step3Data = workflowData.step3 || {};
  const step4Data = workflowData.step4 || {};

  const completionPercentage = Math.round(
    (Object.keys({ ...step1Data, ...step2Data, ...step3Data, ...step4Data }).length / 25) * 100
  );

  const handleContinueToConfirmation = () => {
    onDataChange({ reviewed: true, reviewedAt: new Date() });
    onNext();
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-bold text-gray-900">Summary Review</h2>
        <p className="text-gray-600">
          Please review your complete analysis below. You can edit any section if needed.
        </p>
        
        <div className="flex items-center justify-center gap-4 pt-4">
          <div className="flex items-center gap-2">
            <div className={`w-3 h-3 rounded-full ${completionPercentage >= 70 ? 'bg-green-500' : 'bg-yellow-500'}`} />
            <span className="text-sm font-medium">{completionPercentage}% Complete</span>
          </div>
          <Badge variant={completionPercentage >= 70 ? 'default' : 'secondary'}>
            {completionPercentage >= 70 ? 'Ready for submission' : 'Additional info recommended'}
          </Badge>
        </div>
      </div>

      {/* Personal Profile Summary */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              <User className="w-5 h-5" />
              Personal Profile
            </CardTitle>
            <Button variant="outline" size="sm" onClick={() => setIsEditing('personal')}>
              <Edit3 className="w-4 h-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-gray-500" />
                <span className="font-medium">{step1Data.fullName || 'Not provided'}</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-gray-500" />
                <span className="text-sm">{step1Data.email || 'Not provided'}</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-gray-500" />
                <span className="text-sm">{step1Data.mobile || 'Not provided'}</span>
              </div>
            </div>
            <div className="space-y-2">
              {step1Data.techComfortLevel && (
                <div>
                  <span className="text-sm font-medium">Tech Level: </span>
                  <Badge variant="outline">{step1Data.techComfortLevel}</Badge>
                </div>
              )}
              {step1Data.passions && (
                <div>
                  <span className="text-sm font-medium">Passions: </span>
                  <span className="text-sm text-gray-600">{step1Data.passions.substring(0, 100)}...</span>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Business Overview Summary */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              <Building className="w-5 h-5" />
              Business Overview
            </CardTitle>
            <Button variant="outline" size="sm" onClick={() => setIsEditing('business')}>
              <Edit3 className="w-4 h-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-3">
              <div>
                <span className="text-sm font-medium">Industry: </span>
                <Badge>{step2Data.industryType || 'Not specified'}</Badge>
              </div>
              {step2Data.website && (
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-gray-500" />
                  <a href={step2Data.website} target="_blank" rel="noopener noreferrer" 
                     className="text-sm text-blue-600 hover:underline">
                    {step2Data.website}
                  </a>
                </div>
              )}
              {step2Data.businessRunningLength && (
                <div>
                  <span className="text-sm font-medium">Running: </span>
                  <span className="text-sm">{step2Data.businessRunningLength}</span>
                </div>
              )}
            </div>
            <div className="space-y-3">
              {step2Data.primaryClientTypes?.length > 0 && (
                <div>
                  <span className="text-sm font-medium">Client Types: </span>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {step2Data.primaryClientTypes.map((client: string, index: number) => (
                      <Badge key={index} variant="secondary" className="text-xs">{client}</Badge>
                    ))}
                  </div>
                </div>
              )}
              {step2Data.businessDescription && (
                <div>
                  <span className="text-sm font-medium">Description: </span>
                  <p className="text-sm text-gray-600 mt-1">{step2Data.businessDescription.substring(0, 150)}...</p>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Operational Insights Summary */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              <TrendingUp className="w-5 h-5" />
              Operational Insights
            </CardTitle>
            <Button variant="outline" size="sm" onClick={() => setIsEditing('operations')}>
              <Edit3 className="w-4 h-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {step3Data.currentChallenges?.length > 0 && (
              <div>
                <h4 className="font-medium text-sm mb-2 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-500" />
                  Current Challenges ({step3Data.currentChallenges.length})
                </h4>
                <div className="space-y-1">
                  {step3Data.currentChallenges.slice(0, 3).map((challenge: string, index: number) => (
                    <div key={index} className="text-sm text-gray-600 pl-6">
                      • {challenge.substring(0, 80)}...
                    </div>
                  ))}
                  {step3Data.currentChallenges.length > 3 && (
                    <div className="text-sm text-gray-500 pl-6">
                      +{step3Data.currentChallenges.length - 3} more challenges
                    </div>
                  )}
                </div>
              </div>
            )}

            {step3Data.goals12Months?.length > 0 && (
              <div>
                <h4 className="font-medium text-sm mb-2 flex items-center gap-2">
                  <Target className="w-4 h-4 text-green-500" />
                  12-Month Goals ({step3Data.goals12Months.length})
                </h4>
                <div className="space-y-1">
                  {step3Data.goals12Months.slice(0, 3).map((goal: string, index: number) => (
                    <div key={index} className="text-sm text-gray-600 pl-6">
                      • {goal.substring(0, 80)}...
                    </div>
                  ))}
                </div>
              </div>
            )}

            {step3Data.teamStructure && (
              <div className="flex items-center gap-4 text-sm">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-gray-500" />
                  <span>{step3Data.teamStructure.totalEmployees || 1} employees</span>
                </div>
                {step3Data.teamStructure.contractors > 0 && (
                  <div>
                    <span>{step3Data.teamStructure.contractors} contractors</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Role Objectives Summary */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-lg flex items-center gap-2">
              <CheckSquare className="w-5 h-5" />
              Role Objectives & Tasks
            </CardTitle>
            <Button variant="outline" size="sm" onClick={() => setIsEditing('objectives')}>
              <Edit3 className="w-4 h-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <div className="text-center p-3 bg-blue-50 rounded-lg">
              <div className="text-xl font-bold text-blue-600">
                {step4Data.coreObjectives?.length || 0}
              </div>
              <div className="text-sm text-gray-600">Core Objectives</div>
            </div>
            <div className="text-center p-3 bg-green-50 rounded-lg">
              <div className="text-xl font-bold text-green-600">
                {step4Data.keyTasks?.length || 0}
              </div>
              <div className="text-sm text-gray-600">Key Tasks</div>
            </div>
            <div className="text-center p-3 bg-purple-50 rounded-lg">
              <div className="text-xl font-bold text-purple-600">
                {step4Data.keyTasks?.reduce((sum: number, task: any) => sum + (task.estimatedHours || 0), 0) || 0}h
              </div>
              <div className="text-sm text-gray-600">Total Hours</div>
            </div>
          </div>

          {step4Data.coreObjectives?.length > 0 && (
            <div className="space-y-2">
              <h4 className="font-medium text-sm">Top Objectives:</h4>
              {step4Data.coreObjectives.slice(0, 3).map((objective: string, index: number) => (
                <div key={index} className="flex items-center gap-2 text-sm">
                  <Target className="w-3 h-3 text-blue-500" />
                  <span>{objective}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Completion Status */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Analysis Completion Status</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
            <div className="p-3 bg-green-50 rounded-lg">
              <CheckSquare className="w-6 h-6 mx-auto mb-2 text-green-600" />
              <div className="text-sm font-medium">Personal Profile</div>
              <div className="text-xs text-gray-500">Complete</div>
            </div>
            <div className="p-3 bg-green-50 rounded-lg">
              <Building className="w-6 h-6 mx-auto mb-2 text-green-600" />
              <div className="text-sm font-medium">Business Overview</div>
              <div className="text-xs text-gray-500">Complete</div>
            </div>
            <div className="p-3 bg-green-50 rounded-lg">
              <TrendingUp className="w-6 h-6 mx-auto mb-2 text-green-600" />
              <div className="text-sm font-medium">Operations</div>
              <div className="text-xs text-gray-500">Complete</div>
            </div>
            <div className="p-3 bg-green-50 rounded-lg">
              <Target className="w-6 h-6 mx-auto mb-2 text-green-600" />
              <div className="text-sm font-medium">Objectives</div>
              <div className="text-xs text-gray-500">Complete</div>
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