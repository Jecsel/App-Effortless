/**
 * Comprehensive display page for viewing analysis results
 * Shows all analyzed data in an organized, read-only format
 */

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ScrollArea } from "@/components/ui/scroll-area";
import { 
  User,
  Briefcase,
  Building2,
  Target,
  ListChecks,
  Brain,
  AlertCircle,
  ChevronRight,
  Calendar,
  Globe,
  Heart,
  BookOpen,
  Smile,
  Laptop,
  Clock,
  Users,
  TrendingUp,
  CheckCircle2
} from "lucide-react";
import { apiRequest } from "@/lib/queryClient";

interface AnalysisResultsDisplayProps {
  submissionId: number;
}

interface FieldData {
  value: any;
  confidence?: number;
  sourceQuotes?: Array<{
    quote: string;
    reason?: string;
    confidence?: number;
  }>;
  summary?: string;
  aiModel?: string;
  aiProvider?: string;
  timestamp?: string;
  dataSource?: string;
}

function FieldDisplay({ label, value, icon: Icon, fieldData }: { 
  label: string; 
  value: any; 
  icon?: any;
  fieldData?: FieldData;
}) {
  // Format the display value based on type
  const formatValue = (val: any): string => {
    if (val === null || val === undefined) return 'Not provided';
    if (Array.isArray(val)) return val.join(', ');
    if (typeof val === 'object') {
      // Handle time allocation or other object types
      return Object.entries(val)
        .map(([key, value]) => `${key}: ${value}`)
        .join(', ');
    }
    return String(val);
  };

  const displayValue = formatValue(value);
  const isAIAnalyzed = fieldData?.aiProvider && fieldData?.aiProvider !== 'ghl_crm';
  const isFromCRM = fieldData?.dataSource === 'ghl_crm' || fieldData?.aiProvider === 'ghl_crm';

  return (
    <div className="border-l-4 border-blue-500 pl-4 py-3 space-y-2">
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-3">
          {Icon && <Icon className="w-5 h-5 text-gray-500 mt-0.5" />}
          <div>
            <h4 className="font-medium text-gray-700">{label}</h4>
            <p className="text-gray-900 mt-1 whitespace-pre-wrap">{displayValue}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {fieldData?.confidence && (
            <Badge variant="outline" className="text-xs">
              {fieldData.confidence}% confidence
            </Badge>
          )}
          {isFromCRM && (
            <Badge className="bg-green-100 text-green-700">CRM Data</Badge>
          )}
          {isAIAnalyzed && (
            <Badge className="bg-purple-100 text-purple-700">
              <Brain className="w-3 h-3 mr-1" />
              AI Analyzed
            </Badge>
          )}
        </div>
      </div>
      
      {fieldData?.summary && (
        <p className="text-sm text-gray-600 italic pl-8">{fieldData.summary}</p>
      )}
    </div>
  );
}

export default function AnalysisResultsDisplay({ submissionId }: AnalysisResultsDisplayProps) {
  const [activeTab, setActiveTab] = useState('overview');

  // Fetch analysis data
  const { data: response, isLoading, error } = useQuery({
    queryKey: ['/api/general-analysis/submission', submissionId],
    queryFn: async () => {
      return apiRequest(`/api/general-analysis/submission/${submissionId}`, {
        method: 'GET'
      });
    },
    enabled: !!submissionId
  });

  const submission = response?.submission;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading analysis results...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <Alert variant="destructive" className="m-8">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          Failed to load analysis results. Please try again.
        </AlertDescription>
      </Alert>
    );
  }

  if (!submission) {
    return (
      <Alert className="m-8">
        <AlertCircle className="h-4 w-4" />
        <AlertDescription>
          No analysis data found.
        </AlertDescription>
      </Alert>
    );
  }

  const personalDetails = submission.personalDetails || {};
  const businessDetails = submission.businessDetails || {};
  const operationDetails = submission.operationDetails || {};
  const coreRoleObjectives = submission.coreRoleObjectives || [];
  const keyTasks = submission.keyTasks || [];

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b px-6 py-4">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Analysis Results</h1>
              <p className="text-sm text-gray-500 mt-1">
                Meeting ID: {submission.meetingId} | Created: {new Date(submission.createdAt).toLocaleDateString()}
              </p>
            </div>
            <Badge className="bg-green-100 text-green-700">
              <CheckCircle2 className="w-4 h-4 mr-1" />
              Analysis Complete
            </Badge>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto p-6">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-6 mb-6">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="personal">Personal</TabsTrigger>
            <TabsTrigger value="business">Business</TabsTrigger>
            <TabsTrigger value="operations">Operations</TabsTrigger>
            <TabsTrigger value="objectives">Objectives</TabsTrigger>
            <TabsTrigger value="tasks">Key Tasks</TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Analysis Summary</CardTitle>
              </CardHeader>
              <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="space-y-2">
                  <h3 className="font-semibold flex items-center gap-2">
                    <User className="w-5 h-5" />
                    Contact Information
                  </h3>
                  <p className="text-gray-700">{personalDetails.fullName || 'Not provided'}</p>
                  <p className="text-gray-600 text-sm">{personalDetails.email || 'No email'}</p>
                  <p className="text-gray-600 text-sm">{personalDetails.mobile || 'No phone'}</p>
                </div>
                
                <div className="space-y-2">
                  <h3 className="font-semibold flex items-center gap-2">
                    <Building2 className="w-5 h-5" />
                    Business
                  </h3>
                  <p className="text-gray-700">{businessDetails.industryType || 'Industry not specified'}</p>
                  <p className="text-gray-600 text-sm">{businessDetails.businessRunningLength || 'Duration unknown'}</p>
                </div>
                
                <div className="space-y-2">
                  <h3 className="font-semibold flex items-center gap-2">
                    <Target className="w-5 h-5" />
                    Focus Areas
                  </h3>
                  <p className="text-gray-700">
                    {operationDetails.currentChallenges?.length || 0} Challenges
                  </p>
                  <p className="text-gray-600 text-sm">
                    {coreRoleObjectives?.length || 0} Objectives Set
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Personal Profile Tab */}
          <TabsContent value="personal" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <User className="w-5 h-5" />
                  Personal Profile
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <FieldDisplay 
                  label="Full Name" 
                  value={personalDetails.fullName}
                  icon={User}
                  fieldData={personalDetails.fullNameAnalysis}
                />
                <FieldDisplay 
                  label="Email" 
                  value={personalDetails.email}
                  icon={Globe}
                  fieldData={personalDetails.emailAnalysis}
                />
                <FieldDisplay 
                  label="Mobile" 
                  value={personalDetails.mobile}
                  fieldData={personalDetails.mobileAnalysis}
                />
                <FieldDisplay 
                  label="Birthday" 
                  value={personalDetails.birthday}
                  icon={Calendar}
                  fieldData={personalDetails.birthdayAnalysis}
                />
                <FieldDisplay 
                  label="Passions" 
                  value={personalDetails.passions}
                  icon={Heart}
                  fieldData={personalDetails.passionsAnalysis}
                />
                <FieldDisplay 
                  label="Personality" 
                  value={personalDetails.personality}
                  icon={Smile}
                  fieldData={personalDetails.personalityAnalysis}
                />
                <FieldDisplay 
                  label="Tech Comfort Level" 
                  value={personalDetails.techComfortLevel}
                  icon={Laptop}
                  fieldData={personalDetails.techComfortLevelAnalysis}
                />
                <FieldDisplay 
                  label="Free Time Activities" 
                  value={personalDetails.freeTimeActivities}
                  icon={Clock}
                  fieldData={personalDetails.freeTimeActivitiesAnalysis}
                />
                <FieldDisplay 
                  label="Current Reading" 
                  value={personalDetails.currentReading}
                  icon={BookOpen}
                  fieldData={personalDetails.currentReadingAnalysis}
                />
              </CardContent>
            </Card>
          </TabsContent>

          {/* Business Profile Tab */}
          <TabsContent value="business" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Briefcase className="w-5 h-5" />
                  Business Profile
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <FieldDisplay 
                  label="Website" 
                  value={businessDetails.website}
                  icon={Globe}
                  fieldData={businessDetails.websiteAnalysis}
                />
                <FieldDisplay 
                  label="Social Media Pages" 
                  value={businessDetails.socialPages}
                  fieldData={businessDetails.socialPagesAnalysis}
                />
                <FieldDisplay 
                  label="Industry Type" 
                  value={businessDetails.industryType}
                  icon={Building2}
                  fieldData={businessDetails.industryTypeAnalysis}
                />
                <FieldDisplay 
                  label="Business Description" 
                  value={businessDetails.businessDescription}
                  fieldData={businessDetails.businessDescriptionAnalysis}
                />
                <FieldDisplay 
                  label="Primary Client Types" 
                  value={businessDetails.primaryClientTypes}
                  icon={Users}
                  fieldData={businessDetails.primaryClientTypesAnalysis}
                />
                <FieldDisplay 
                  label="Core Company Values" 
                  value={businessDetails.coreCompanyValues}
                  icon={Heart}
                  fieldData={businessDetails.coreCompanyValuesAnalysis}
                />
                <FieldDisplay 
                  label="Years in Business" 
                  value={businessDetails.businessRunningLength}
                  icon={Clock}
                  fieldData={businessDetails.businessRunningLengthAnalysis}
                />
                <FieldDisplay 
                  label="Current Software Tools" 
                  value={businessDetails.currentSoftwareTools}
                  icon={Laptop}
                  fieldData={businessDetails.currentSoftwareToolsAnalysis}
                />
              </CardContent>
            </Card>
          </TabsContent>

          {/* Operational Insights Tab */}
          <TabsContent value="operations" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <TrendingUp className="w-5 h-5" />
                  Operational Insights
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-6">
                <FieldDisplay 
                  label="Current Challenges" 
                  value={operationDetails.currentChallenges}
                  icon={AlertCircle}
                  fieldData={operationDetails.currentChallengesAnalysis}
                />
                
                {operationDetails.timeAllocationData && (
                  <div className="border-l-4 border-blue-500 pl-4 py-3">
                    <h4 className="font-medium text-gray-700 flex items-center gap-2">
                      <Clock className="w-5 h-5" />
                      Time Allocation
                    </h4>
                    <div className="mt-2 grid grid-cols-2 gap-3">
                      {Object.entries(operationDetails.timeAllocationData).map(([key, value]) => (
                        <div key={key} className="flex justify-between">
                          <span className="text-gray-600">{key}:</span>
                          <span className="font-medium">{value}%</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {operationDetails.busyImpactData && (
                  <div className="border-l-4 border-blue-500 pl-4 py-3">
                    <h4 className="font-medium text-gray-700">Busy Impact Scores</h4>
                    <div className="mt-2 grid grid-cols-2 gap-3">
                      {Object.entries(operationDetails.busyImpactData).map(([key, value]) => (
                        <div key={key} className="flex justify-between">
                          <span className="text-gray-600">{key}:</span>
                          <span className="font-medium">{value}/10</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <FieldDisplay 
                  label="12-Month Goals" 
                  value={operationDetails.goals12Months}
                  icon={Target}
                  fieldData={operationDetails.goals12MonthsAnalysis}
                />

                {operationDetails.teamStructureData && (
                  <FieldDisplay 
                    label="Team Structure" 
                    value={operationDetails.teamStructureData}
                    icon={Users}
                    fieldData={operationDetails.teamStructureDataAnalysis}
                  />
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Core Role Objectives Tab */}
          <TabsContent value="objectives" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Target className="w-5 h-5" />
                  Core Role Objectives
                </CardTitle>
              </CardHeader>
              <CardContent>
                {coreRoleObjectives && coreRoleObjectives.length > 0 ? (
                  <div className="space-y-4">
                    {coreRoleObjectives.map((objective: any, index: number) => (
                      <div key={index} className="border-l-4 border-green-500 pl-4 py-3">
                        <div className="flex items-start justify-between">
                          <div>
                            <h4 className="font-medium text-gray-900">
                              {objective.title || `Objective ${index + 1}`}
                            </h4>
                            <p className="text-gray-700 mt-1">{objective.description || objective}</p>
                            {objective.metrics && (
                              <div className="mt-2 text-sm text-gray-600">
                                <strong>Metrics:</strong> {objective.metrics}
                              </div>
                            )}
                          </div>
                          {objective.priority && (
                            <Badge variant="outline">{objective.priority}</Badge>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-500">No objectives have been set yet.</p>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Key Tasks Tab */}
          <TabsContent value="tasks" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <ListChecks className="w-5 h-5" />
                  Key Tasks
                </CardTitle>
              </CardHeader>
              <CardContent>
                {keyTasks && keyTasks.length > 0 ? (
                  <div className="space-y-4">
                    {keyTasks.map((task: any, index: number) => (
                      <div key={index} className="border-l-4 border-purple-500 pl-4 py-3">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <h4 className="font-medium text-gray-900">
                              {task.name || task.task || `Task ${index + 1}`}
                            </h4>
                            {task.description && (
                              <p className="text-gray-700 mt-1">{task.description}</p>
                            )}
                            {task.category && (
                              <Badge className="mt-2" variant="secondary">
                                {task.category}
                              </Badge>
                            )}
                          </div>
                          {task.frequency && (
                            <Badge variant="outline">{task.frequency}</Badge>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-500">No key tasks have been identified yet.</p>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}