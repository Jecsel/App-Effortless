import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useQuery } from '@tanstack/react-query';
import { Loader2, User, Briefcase, Target, CheckCircle2, ListChecks, AlertCircle, Clock, Users, TrendingUp, DollarSign, Brain } from 'lucide-react';
import { AIMetadataDetailsModal } from './shared-analysis/AIMetadataDetailsModal';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { FieldAIMetadata } from './FieldAIMetadata';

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
  aiConfidenceScores?: any;
}

interface WorkflowFormDisplayProps {
  meetingId: number;
}

export function WorkflowFormDisplay({ meetingId }: WorkflowFormDisplayProps) {
  const [showMetadataModal, setShowMetadataModal] = useState(false);
  const [aiMetadata, setAiMetadata] = useState<any>(null);
  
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

  // Extract and process AI metadata when submission data is available
  useEffect(() => {
    if (data?.aiConfidenceScores) {
      const metadata = extractComprehensiveMetadata(data);
      setAiMetadata(metadata);
    }
  }, [data]);

  // Helper to extract comprehensive metadata from AI confidence scores
  const extractComprehensiveMetadata = (submission: any) => {
    if (!submission?.aiConfidenceScores) return null;
    
    const scores = submission.aiConfidenceScores;
    const metadata: any = {
      overallMetrics: {
        totalFields: 32,
        analyzedFields: 0,
        averageConfidence: 0,
        aiModel: scores.model || 'claude-3-5-sonnet-20241022',
        analysisTime: scores.analysisTime
      }
    };
    
    // Extract metadata for each step
    if (scores.fieldMetadata?.step1) {
      metadata.step1 = extractStepMetadata(scores.fieldMetadata.step1, 'Personal Profile');
      metadata.overallMetrics.analyzedFields += metadata.step1.fields.length;
    }
    
    if (scores.fieldMetadata?.step2) {
      metadata.step2 = extractStepMetadata(scores.fieldMetadata.step2, 'Business Core');
      metadata.overallMetrics.analyzedFields += metadata.step2.fields.length;
    }
    
    if (scores.fieldMetadata?.step3) {
      metadata.step3 = extractStepMetadata(scores.fieldMetadata.step3, 'Operational Insights');
      metadata.overallMetrics.analyzedFields += metadata.step3.fields.length;
    }
    
    if (scores.fieldMetadata?.step4) {
      metadata.step4 = extractStepMetadata(scores.fieldMetadata.step4, 'Core Role Objectives');
      metadata.overallMetrics.analyzedFields += metadata.step4.fields.length;
    }
    
    if (scores.fieldMetadata?.step5) {
      metadata.step5 = extractStepMetadata(scores.fieldMetadata.step5, 'Key Tasks');
      metadata.overallMetrics.analyzedFields += metadata.step5.fields.length;
    }
    
    // Calculate average confidence
    const allConfidences: number[] = [];
    ['step1', 'step2', 'step3', 'step4', 'step5'].forEach(step => {
      if (metadata[step]) {
        metadata[step].fields.forEach((field: any) => {
          if (field.confidence) allConfidences.push(field.confidence);
        });
      }
    });
    
    if (allConfidences.length > 0) {
      metadata.overallMetrics.averageConfidence = 
        allConfidences.reduce((sum, c) => sum + c, 0) / allConfidences.length;
    }
    
    return metadata;
  };
  
  // Helper to extract metadata for a specific step
  const extractStepMetadata = (stepData: any, stepName: string) => {
    const fields: any[] = [];
    let totalConfidence = 0;
    let confidenceCount = 0;
    
    Object.entries(stepData).forEach(([fieldName, fieldData]: [string, any]) => {
      if (fieldData && typeof fieldData === 'object') {
        const field = {
          fieldName,
          value: fieldData.value,
          confidence: fieldData.confidence || 0.7,
          model: fieldData.model || 'claude-3-5-sonnet-20241022',
          source: fieldData.source || 'transcript',
          sourceQuotes: fieldData.sourceQuotes || fieldData.details?.sourceQuotes || [],
          logicSummary: fieldData.logicSummary,
          details: fieldData.details,
          prompt: fieldData.prompt || fieldData.details?.prompt
        };
        
        fields.push(field);
        if (field.confidence) {
          totalConfidence += field.confidence;
          confidenceCount++;
        }
      }
    });
    
    return {
      stepName,
      fields,
      completionPercentage: (fields.length / 11) * 100,
      overallConfidence: confidenceCount > 0 ? totalConfidence / confidenceCount : 0.7
    };
  };
  
  // Helper to get field metadata
  const getFieldMetadata = (step: number, fieldName: string) => {
    if (!data?.aiConfidenceScores?.fieldMetadata) return undefined;
    const stepKey = `step${step}`;
    const metadata = data.aiConfidenceScores.fieldMetadata[stepKey]?.[fieldName];
    if (!metadata) return undefined;
    
    // Add prompt if it exists in details or root
    return {
      ...metadata,
      prompt: metadata.prompt || metadata.details?.prompt || `Extract ${fieldName} from the transcript`
    };
  };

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

      {/* AI Analysis Metrics Card */}
      {aiMetadata && aiMetadata.overallMetrics && (
        <Card className="mb-4">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center justify-between text-lg">
              <div className="flex items-center gap-2">
                <Brain className="w-5 h-5 text-blue-600" />
                AI Analysis Overview
              </div>
              <Button 
                variant="outline" 
                size="sm"
                onClick={() => setShowMetadataModal(true)}
                className="flex items-center gap-1"
              >
                <Brain className="w-4 h-4" />
                View Details
              </Button>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <span className="text-sm font-medium text-gray-600">Fields Analyzed</span>
                <p className="text-lg font-semibold">
                  {aiMetadata.overallMetrics.analyzedFields} / {aiMetadata.overallMetrics.totalFields}
                </p>
                <Progress 
                  value={(aiMetadata.overallMetrics.analyzedFields / aiMetadata.overallMetrics.totalFields) * 100} 
                  className="mt-1"
                />
              </div>
              <div>
                <span className="text-sm font-medium text-gray-600">Average Confidence</span>
                <p className="text-lg font-semibold">
                  {(aiMetadata.overallMetrics.averageConfidence * 100).toFixed(1)}%
                </p>
                <Badge 
                  className={`mt-1 text-xs ${
                    aiMetadata.overallMetrics.averageConfidence >= 0.8 
                      ? 'bg-green-100 text-green-700' 
                      : aiMetadata.overallMetrics.averageConfidence >= 0.6 
                        ? 'bg-yellow-100 text-yellow-700' 
                        : 'bg-red-100 text-red-700'
                  }`}
                >
                  {aiMetadata.overallMetrics.averageConfidence >= 0.8 ? 'High' : 
                   aiMetadata.overallMetrics.averageConfidence >= 0.6 ? 'Medium' : 'Low'} Confidence
                </Badge>
              </div>
              <div>
                <span className="text-sm font-medium text-gray-600">AI Model</span>
                <p className="text-sm font-medium mt-1">
                  {aiMetadata.overallMetrics.aiModel?.includes('claude') ? 'Claude 3.5 Sonnet' : 
                   aiMetadata.overallMetrics.aiModel?.includes('gpt-4') ? 'GPT-4' : 
                   aiMetadata.overallMetrics.aiModel || 'AI Assistant'}
                </p>
                {aiMetadata.overallMetrics.analysisTime && (
                  <p className="text-xs text-gray-500 mt-1">
                    Analyzed: {new Date(aiMetadata.overallMetrics.analysisTime).toLocaleString()}
                  </p>
                )}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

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
            <CardTitle className="flex items-center justify-between text-lg">
              <div className="flex items-center gap-2">
                <User className="w-5 h-5 text-blue-600" />
                Step 1: Personal Profile
              </div>
              {aiMetadata?.step1 && (
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={() => setShowMetadataModal(true)}
                  className="flex items-center gap-1"
                >
                  <Brain className="w-4 h-4 text-blue-500" />
                  <span className="text-xs">{(aiMetadata.step1.overallConfidence * 100).toFixed(0)}% AI</span>
                </Button>
              )}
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
              <FieldAIMetadata
                fieldName="passions"
                fieldLabel="Passions"
                fieldValue={data.step1.passions}
                aiMetadata={getFieldMetadata(1, 'passions')}
              />
              <FieldAIMetadata
                fieldName="personality"
                fieldLabel="Personality Traits"
                fieldValue={data.step1.personality}
                aiMetadata={getFieldMetadata(1, 'personality')}
              />
              <FieldAIMetadata
                fieldName="freeTimeActivities"
                fieldLabel="Free Time Activities"
                fieldValue={data.step1.freeTimeActivities}
                aiMetadata={getFieldMetadata(1, 'freeTimeActivities')}
              />
              <FieldAIMetadata
                fieldName="currentReading"
                fieldLabel="Currently Reading"
                fieldValue={data.step1.currentReading}
                aiMetadata={getFieldMetadata(1, 'currentReading')}
              />
            </div>
          </CardContent>
          </Card>
        </TabsContent>

        {/* Step 2: Business Intelligence */}
        <TabsContent value="step2" className="mt-4 max-h-[50vh] overflow-y-auto">
          <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center justify-between text-lg">
              <div className="flex items-center gap-2">
                <Briefcase className="w-5 h-5 text-purple-600" />
                Step 2: Business Intelligence
              </div>
              {aiMetadata?.step2 && (
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={() => setShowMetadataModal(true)}
                  className="flex items-center gap-1"
                >
                  <Brain className="w-4 h-4 text-blue-500" />
                  <span className="text-xs">{(aiMetadata.step2.overallConfidence * 100).toFixed(0)}% AI</span>
                </Button>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <span className="text-sm font-medium text-gray-600">Business Description</span>
              <p className="text-sm">{data.step2.businessDescription || 'Not provided'}</p>
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <FieldAIMetadata
                fieldName="industryType"
                fieldLabel="Industry Type"
                fieldValue={data.step2.industryType}
                aiMetadata={getFieldMetadata(2, 'industryType')}
              />
              <div>
                <span className="text-sm font-medium text-gray-600">Years in Business</span>
                <Badge variant="secondary" className="mt-1">
                  {data.step2.businessRunningLength || 'Not specified'}
                </Badge>
              </div>
            </div>
            
            <Separator className="my-3" />
            
            <div className="space-y-2">
              <FieldAIMetadata
                fieldName="primaryClientTypes"
                fieldLabel="Primary Client Types"
                fieldValue={data.step2.primaryClientTypes}
                aiMetadata={getFieldMetadata(2, 'primaryClientTypes')}
              />
              <FieldAIMetadata
                fieldName="coreCompanyValues"
                fieldLabel="Core Company Values"
                fieldValue={data.step2.coreCompanyValues}
                aiMetadata={getFieldMetadata(2, 'coreCompanyValues')}
              />
              <FieldAIMetadata
                fieldName="currentSoftwareTools"
                fieldLabel="Current Software Tools"
                fieldValue={data.step2.currentSoftwareTools}
                aiMetadata={getFieldMetadata(2, 'currentSoftwareTools')}
              />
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
            <CardTitle className="flex items-center justify-between text-lg">
              <div className="flex items-center gap-2">
                <Target className="w-5 h-5 text-orange-600" />
                Step 3: Operational Insights
              </div>
              {aiMetadata?.step3 && (
                <Button 
                  variant="ghost" 
                  size="sm"
                  onClick={() => setShowMetadataModal(true)}
                  className="flex items-center gap-1"
                >
                  <Brain className="w-4 h-4 text-blue-500" />
                  <span className="text-xs">{(aiMetadata.step3.overallConfidence * 100).toFixed(0)}% AI</span>
                </Button>
              )}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Current Challenges */}
            <FieldAIMetadata
              fieldName="currentChallenges"
              fieldLabel="Current Challenges"
              fieldValue={data.step3.currentChallenges}
              aiMetadata={getFieldMetadata(3, 'currentChallenges')}
            />

            {/* 12-Month Goals */}
            <FieldAIMetadata
              fieldName="goals12Months"
              fieldLabel="12-Month Goals"
              fieldValue={data.step3.goals12Months}
              aiMetadata={getFieldMetadata(3, 'goals12Months')}
            />

            {/* Time Allocation */}
            <FieldAIMetadata
              fieldName="timeAllocation"
              fieldLabel="Time Allocation"
              fieldValue={data.step3.timeAllocation}
              aiMetadata={getFieldMetadata(3, 'timeAllocation')}
            />

            {/* Team Structure */}
            <FieldAIMetadata
              fieldName="teamStructure"
              fieldLabel="Team Structure"
              fieldValue={data.step3.teamStructure}
              aiMetadata={getFieldMetadata(3, 'teamStructure')}
            />
            
            {/* Busy Impact */}
            {data.step3.busyImpact && (
              <FieldAIMetadata
                fieldName="busyImpact"
                fieldLabel="Impact When Busy"
                fieldValue={data.step3.busyImpact}
                aiMetadata={getFieldMetadata(3, 'busyImpact')}
              />
            )}
          </CardContent>
          </Card>
        </TabsContent>

        {/* Step 4: Role Objectives */}
        <TabsContent value="step4" className="mt-4 max-h-[50vh] overflow-y-auto">
          {data.step4 && (
            <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center justify-between text-lg">
                <div className="flex items-center gap-2">
                  <Target className="w-5 h-5 text-green-600" />
                  Step 4: Core Role Objectives
                </div>
                {aiMetadata?.step4 && (
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => setShowMetadataModal(true)}
                    className="flex items-center gap-1"
                  >
                    <Brain className="w-4 h-4 text-blue-500" />
                    <span className="text-xs">{(aiMetadata.step4.overallConfidence * 100).toFixed(0)}% AI</span>
                  </Button>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <FieldAIMetadata
                fieldName="coreObjectives"
                fieldLabel="Core Role Objectives"
                fieldValue={data.step4.coreObjectives}
                aiMetadata={getFieldMetadata(4, 'coreObjectives')}
              />
            </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* Step 5: Key Tasks */}
        <TabsContent value="step5" className="mt-4 max-h-[50vh] overflow-y-auto">
          {data.step5 && (
            <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center justify-between text-lg">
                <div className="flex items-center gap-2">
                  <ListChecks className="w-5 h-5 text-indigo-600" />
                  Step 5: Key Tasks {data.step5.keyTasks && data.step5.keyTasks.length > 0 && `(${data.step5.keyTasks.length} tasks)`}
                </div>
                {aiMetadata?.step5 && (
                  <Button 
                    variant="ghost" 
                    size="sm"
                    onClick={() => setShowMetadataModal(true)}
                    className="flex items-center gap-1"
                  >
                    <Brain className="w-4 h-4 text-blue-500" />
                    <span className="text-xs">{(aiMetadata.step5.overallConfidence * 100).toFixed(0)}% AI</span>
                  </Button>
                )}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <FieldAIMetadata
                fieldName="keyTasks"
                fieldLabel="Key Tasks to Complete"
                fieldValue={data.step5.keyTasks}
                aiMetadata={getFieldMetadata(5, 'keyTasks')}
              />
            </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      {/* AI Metadata Details Modal */}
      {aiMetadata && (
        <AIMetadataDetailsModal
          isOpen={showMetadataModal}
          onClose={() => setShowMetadataModal(false)}
          metadata={aiMetadata}
          showProgressOnly={false}
        />
      )}
    </div>
  );
}