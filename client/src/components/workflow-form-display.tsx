import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useQuery } from '@tanstack/react-query';
import { Loader2, User, Briefcase, Target, CheckCircle2, ListChecks, AlertCircle, Clock, Users, TrendingUp, DollarSign } from 'lucide-react';

interface WorkflowSubmission {
  id: number;
  meetingId: number;
  shareToken: string;
  currentStep: number;
  isCompleted: boolean;
  completedAt?: string;
  
  step1: {
    fullName?: string;
    email?: string;
    mobile?: string;
    passions?: string;
    personality?: string;
    techComfortLevel?: string;
    freeTimeActivities?: string;
    currentReading?: string;
  };
  
  step2: {
    industryType?: string[];
    businessDescription?: string;
    primaryClientTypes?: string[];
    coreCompanyValues?: string[];
    businessRunningLength?: string;
    currentSoftwareTools?: string[];
    website?: string;
    socialPages?: string[];
  };
  
  step3: {
    currentChallenges?: any[];
    goals12Months?: any[];
    timeAllocation?: {
      adminWork?: number;
      clientWork?: number;
      businessDevelopment?: number;
      other?: number;
    };
    teamStructure?: {
      totalEmployees?: number;
      roles?: string[];
    };
    busyImpact?: any;
  };
  
  step4: {
    coreObjectives?: any[];
  };
  
  step5: {
    keyTasks?: any[];
  };
  
  aiMetadata?: any;
  aiScores?: any;
}

interface WorkflowFormDisplayProps {
  meetingId: number;
}

export function WorkflowFormDisplay({ meetingId }: WorkflowFormDisplayProps) {
  const { data: submission, isLoading, error } = useQuery<{ success: boolean; submission: WorkflowSubmission }>({
    queryKey: [`/api/shared-workflow/meeting/${meetingId}/complete-submission`],
    enabled: !!meetingId,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-6 h-6 animate-spin mr-2" />
        Loading workflow data...
      </div>
    );
  }

  if (error || !submission?.submission) {
    return (
      <div className="text-center py-8">
        <AlertCircle className="w-12 h-12 text-gray-400 mx-auto mb-4" />
        <p className="text-gray-600">No completed workflow found for this meeting</p>
      </div>
    );
  }

  const data = submission.submission;

  const formatArrayField = (value: any): string => {
    if (!value) return 'Not provided';
    if (typeof value === 'string') {
      try {
        const parsed = JSON.parse(value);
        if (Array.isArray(parsed)) return parsed.join(', ');
      } catch {
        return value;
      }
    }
    if (Array.isArray(value)) return value.join(', ');
    return String(value);
  };

  return (
    <div className="space-y-4 p-4">
      {/* Completion Status */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="w-5 h-5 text-green-600" />
          <span className="font-medium">Workflow Completed</span>
        </div>
        {data.completedAt && (
          <Badge variant="outline" className="text-xs">
            Completed: {new Date(data.completedAt).toLocaleDateString()}
          </Badge>
        )}
      </div>

      {/* Tabs for each step */}
      <Tabs defaultValue="step1" className="w-full">
        <TabsList className="grid grid-cols-5 w-full">
          <TabsTrigger value="step1" className="text-xs">
            <User className="w-4 h-4 mr-1" />
            Personal
          </TabsTrigger>
          <TabsTrigger value="step2" className="text-xs">
            <Briefcase className="w-4 h-4 mr-1" />
            Business
          </TabsTrigger>
          <TabsTrigger value="step3" className="text-xs">
            <Target className="w-4 h-4 mr-1" />
            Operational
          </TabsTrigger>
          <TabsTrigger value="step4" className="text-xs">
            <Target className="w-4 h-4 mr-1" />
            Objectives
          </TabsTrigger>
          <TabsTrigger value="step5" className="text-xs">
            <ListChecks className="w-4 h-4 mr-1" />
            Tasks{data.step5?.keyTasks && data.step5.keyTasks.length > 0 && ` (${data.step5.keyTasks.length})`}
          </TabsTrigger>
        </TabsList>

        {/* Step 1: Personal Profile */}
        <TabsContent value="step1" className="mt-4 max-h-[50vh] overflow-y-auto">
          <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <User className="w-5 h-5 text-blue-600" />
              Step 1: Personal Profile
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="text-sm font-medium text-gray-600">Full Name</span>
                <p className="text-sm">{data.step1.fullName || 'Not provided'}</p>
              </div>
              <div>
                <span className="text-sm font-medium text-gray-600">Email</span>
                <p className="text-sm">{data.step1.email || 'Not provided'}</p>
              </div>
              <div>
                <span className="text-sm font-medium text-gray-600">Phone</span>
                <p className="text-sm">{data.step1.mobile || 'Not provided'}</p>
              </div>
              <div>
                <span className="text-sm font-medium text-gray-600">Tech Comfort Level</span>
                <Badge variant="secondary" className="mt-1">
                  {data.step1.techComfortLevel || 'Not specified'}
                </Badge>
              </div>
            </div>
            
            <Separator className="my-3" />
            
            <div className="space-y-2">
              <div>
                <span className="text-sm font-medium text-gray-600">Passions</span>
                <p className="text-sm">{formatArrayField(data.step1.passions)}</p>
              </div>
              <div>
                <span className="text-sm font-medium text-gray-600">Personality Traits</span>
                <p className="text-sm">{formatArrayField(data.step1.personality)}</p>
              </div>
              <div>
                <span className="text-sm font-medium text-gray-600">Free Time Activities</span>
                <p className="text-sm">{formatArrayField(data.step1.freeTimeActivities)}</p>
              </div>
              <div>
                <span className="text-sm font-medium text-gray-600">Currently Reading</span>
                <p className="text-sm">{formatArrayField(data.step1.currentReading)}</p>
              </div>
            </div>
          </CardContent>
          </Card>
        </TabsContent>

        {/* Step 2: Business Intelligence */}
        <TabsContent value="step2" className="mt-4 max-h-[50vh] overflow-y-auto">
          <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Briefcase className="w-5 h-5 text-purple-600" />
              Step 2: Business Intelligence
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <span className="text-sm font-medium text-gray-600">Business Description</span>
              <p className="text-sm">{data.step2.businessDescription || 'Not provided'}</p>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div>
                <span className="text-sm font-medium text-gray-600">Industry Type</span>
                <p className="text-sm">{formatArrayField(data.step2.industryType)}</p>
              </div>
              <div>
                <span className="text-sm font-medium text-gray-600">Years in Business</span>
                <Badge variant="secondary" className="mt-1">
                  {data.step2.businessRunningLength || 'Not specified'}
                </Badge>
              </div>
            </div>
            
            <Separator className="my-3" />
            
            <div className="space-y-2">
              <div>
                <span className="text-sm font-medium text-gray-600">Primary Client Types</span>
                <p className="text-sm">{formatArrayField(data.step2.primaryClientTypes)}</p>
              </div>
              <div>
                <span className="text-sm font-medium text-gray-600">Core Company Values</span>
                <p className="text-sm">{formatArrayField(data.step2.coreCompanyValues)}</p>
              </div>
              <div>
                <span className="text-sm font-medium text-gray-600">Current Software Tools</span>
                <p className="text-sm">{formatArrayField(data.step2.currentSoftwareTools)}</p>
              </div>
              {data.step2.website && (
                <div>
                  <span className="text-sm font-medium text-gray-600">Website</span>
                  <p className="text-sm">{data.step2.website}</p>
                </div>
              )}
            </div>
          </CardContent>
          </Card>
        </TabsContent>

        {/* Step 3: Operational Insights */}
        <TabsContent value="step3" className="mt-4 max-h-[50vh] overflow-y-auto">
          <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Target className="w-5 h-5 text-orange-600" />
              Step 3: Operational Insights
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Current Challenges */}
            {data.step3.currentChallenges && data.step3.currentChallenges.length > 0 && (
              <div>
                <span className="text-sm font-medium text-gray-600 flex items-center gap-1 mb-2">
                  <AlertCircle className="w-4 h-4 text-red-500" />
                  Current Challenges
                </span>
                <ul className="space-y-1">
                  {data.step3.currentChallenges.map((challenge: any, index: number) => (
                    <li key={index} className="text-sm flex items-start gap-2">
                      <span className="w-2 h-2 bg-red-500 rounded-full mt-1.5 flex-shrink-0" />
                      {typeof challenge === 'string' ? challenge : challenge.challenge || challenge.title || 'Challenge'}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* 12-Month Goals */}
            {data.step3.goals12Months && data.step3.goals12Months.length > 0 && (
              <div>
                <span className="text-sm font-medium text-gray-600 flex items-center gap-1 mb-2">
                  <TrendingUp className="w-4 h-4 text-green-500" />
                  12-Month Goals
                </span>
                <ul className="space-y-1">
                  {data.step3.goals12Months.map((goal: any, index: number) => (
                    <li key={index} className="text-sm flex items-start gap-2">
                      <span className="w-2 h-2 bg-green-500 rounded-full mt-1.5 flex-shrink-0" />
                      {typeof goal === 'string' ? goal : goal.goal || goal.title || 'Goal'}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Time Allocation */}
            {data.step3.timeAllocation && (
              <div>
                <span className="text-sm font-medium text-gray-600 flex items-center gap-1 mb-2">
                  <Clock className="w-4 h-4 text-blue-500" />
                  Time Allocation
                </span>
                <div className="grid grid-cols-2 gap-3">
                  {data.step3.timeAllocation.adminWork !== undefined && (
                    <div className="flex justify-between items-center bg-gray-50 rounded px-2 py-1">
                      <span className="text-sm">Admin Work</span>
                      <Badge variant="secondary">{data.step3.timeAllocation.adminWork}%</Badge>
                    </div>
                  )}
                  {data.step3.timeAllocation.clientWork !== undefined && (
                    <div className="flex justify-between items-center bg-gray-50 rounded px-2 py-1">
                      <span className="text-sm">Client Work</span>
                      <Badge variant="secondary">{data.step3.timeAllocation.clientWork}%</Badge>
                    </div>
                  )}
                  {data.step3.timeAllocation.businessDevelopment !== undefined && (
                    <div className="flex justify-between items-center bg-gray-50 rounded px-2 py-1">
                      <span className="text-sm">Business Development</span>
                      <Badge variant="secondary">{data.step3.timeAllocation.businessDevelopment}%</Badge>
                    </div>
                  )}
                  {data.step3.timeAllocation.other !== undefined && (
                    <div className="flex justify-between items-center bg-gray-50 rounded px-2 py-1">
                      <span className="text-sm">Other</span>
                      <Badge variant="secondary">{data.step3.timeAllocation.other}%</Badge>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Team Structure */}
            {data.step3.teamStructure && (
              <div>
                <span className="text-sm font-medium text-gray-600 flex items-center gap-1 mb-2">
                  <Users className="w-4 h-4 text-purple-500" />
                  Team Structure
                </span>
                <div className="space-y-1">
                  {data.step3.teamStructure.totalEmployees !== undefined && (
                    <p className="text-sm">
                      <span className="font-medium">Total Employees:</span> {data.step3.teamStructure.totalEmployees}
                    </p>
                  )}
                  {data.step3.teamStructure.roles && data.step3.teamStructure.roles.length > 0 && (
                    <p className="text-sm">
                      <span className="font-medium">Roles:</span> {data.step3.teamStructure.roles.join(', ')}
                    </p>
                  )}
                </div>
              </div>
            )}
          </CardContent>
          </Card>
        </TabsContent>

        {/* Step 4: Role Objectives */}
        <TabsContent value="step4" className="mt-4 max-h-[50vh] overflow-y-auto">
          {data.step4 && (
            <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Target className="w-5 h-5 text-green-600" />
                Step 4: Core Role Objectives
              </CardTitle>
            </CardHeader>
            <CardContent>
              {data.step4.coreObjectives && data.step4.coreObjectives.length > 0 ? (
                <div className="space-y-3">
                  {data.step4.coreObjectives.map((objective: any, index: number) => (
                    <div key={index} className="border-l-2 border-green-500 pl-3">
                      <p className="text-sm font-medium">
                        {objective.text || objective.objective || objective.keyPriority || `Objective ${index + 1}`}
                      </p>
                      {objective.isApproved && (
                        <Badge variant="outline" className="mt-1 text-xs">
                          <CheckCircle2 className="w-3 h-3 mr-1" />
                          Approved
                        </Badge>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-500 italic">No objectives defined</p>
              )}
            </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Step 5: Key Tasks */}
        <TabsContent value="step5" className="mt-4 max-h-[50vh] overflow-y-auto">
          {data.step5 && (
            <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-lg">
                <ListChecks className="w-5 h-5 text-indigo-600" />
                Step 5: Key Tasks {data.step5.keyTasks && data.step5.keyTasks.length > 0 && `(${data.step5.keyTasks.length} tasks)`}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {data.step5.keyTasks && data.step5.keyTasks.length > 0 ? (
                <div className="space-y-2">
                  {data.step5.keyTasks.map((task: any, index: number) => (
                    <div key={index} className="flex items-start gap-2">
                      <span className="w-6 h-6 bg-indigo-100 text-indigo-700 rounded-full flex items-center justify-center text-xs font-medium flex-shrink-0 mt-0.5">
                        {index + 1}
                      </span>
                      <p className="text-sm">
                        {task.text || task.title || task.description || task.task || `Task ${index + 1}`}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-500 italic">No tasks defined</p>
              )}
            </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* AI Analysis Metadata */}
      {data.aiScores && (
        <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-lg">
                AI Analysis Confidence
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-3 gap-4">
                {data.aiScores.confidenceStep1 !== undefined && (
                  <div>
                    <span className="text-xs text-gray-600">Step 1</span>
                    <Badge variant="outline" className="ml-1">
                      {Math.round(data.aiScores.confidenceStep1 * 100)}%
                    </Badge>
                  </div>
                )}
                {data.aiScores.confidenceStep2 !== undefined && (
                  <div>
                    <span className="text-xs text-gray-600">Step 2</span>
                    <Badge variant="outline" className="ml-1">
                      {Math.round(data.aiScores.confidenceStep2 * 100)}%
                    </Badge>
                  </div>
                )}
                {data.aiScores.confidenceStep3 !== undefined && (
                  <div>
                    <span className="text-xs text-gray-600">Step 3</span>
                    <Badge variant="outline" className="ml-1">
                      {Math.round(data.aiScores.confidenceStep3 * 100)}%
                    </Badge>
                  </div>
                )}
              </div>
            </CardContent>
        </Card>
      )}
    </div>
  );
}