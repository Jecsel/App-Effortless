// Final Step: Combined Summary Review & Thank You component for 5-step shared analysis workflow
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
  Edit3,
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
  const [isEditing, setIsEditing] = useState<string | null>(null);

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
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Header with completion status */}
      <div className="text-center space-y-4">
        <h2 className="text-2xl font-bold text-gray-900">
          Analysis Complete - Final Review
        </h2>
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
          Complete Analysis
        </Button>
      </div>
    </div>
  );
}