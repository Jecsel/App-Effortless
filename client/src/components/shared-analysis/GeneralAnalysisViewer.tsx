/**
 * Component for viewing and managing general analysis data in the new step-based format
 */

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { 
  ChevronDown, 
  ChevronRight,
  Brain,
  User,
  Building2,
  Settings,
  Target,
  ListChecks,
  AlertCircle,
  CheckCircle2,
  Clock
} from "lucide-react";
import { GeneralAnalysisStructure, AnalysisStep } from '@shared/types/generalAnalysisStructure';
import { StandardFieldStructure } from '@shared/types/analysisFieldStructure';
import { format } from 'date-fns';

interface GeneralAnalysisViewerProps {
  analysis: GeneralAnalysisStructure;
  showMetadata?: boolean;
  editable?: boolean;
  onUpdateStep?: (stepNumber: number, fields: any) => void;
}

export function GeneralAnalysisViewer({ 
  analysis, 
  showMetadata = true,
  editable = false,
  onUpdateStep
}: GeneralAnalysisViewerProps) {
  const [expandedSteps, setExpandedSteps] = useState<number[]>([1, 2, 3]);
  const [activeTab, setActiveTab] = useState('overview');

  const toggleStep = (stepNumber: number) => {
    setExpandedSteps(prev => 
      prev.includes(stepNumber) 
        ? prev.filter(s => s !== stepNumber)
        : [...prev, stepNumber]
    );
  };

  const getStepIcon = (stepNumber: number) => {
    switch (stepNumber) {
      case 1: return <User className="w-4 h-4" />;
      case 2: return <Building2 className="w-4 h-4" />;
      case 3: return <Settings className="w-4 h-4" />;
      case 4: return <Target className="w-4 h-4" />;
      case 5: return <ListChecks className="w-4 h-4" />;
      default: return <Brain className="w-4 h-4" />;
    }
  };

  const getStepTitle = (stepNumber: number) => {
    switch (stepNumber) {
      case 1: return 'Personal Profile';
      case 2: return 'Business Details';
      case 3: return 'Operational Insights';
      case 4: return 'Core Role Objectives';
      case 5: return 'Key Tasks';
      default: return `Step ${stepNumber}`;
    }
  };

  const renderFieldValue = (field: StandardFieldStructure | any) => {
    if (!field) return <span className="text-muted-foreground">Not available</span>;
    
    if (typeof field === 'object' && 'value' in field) {
      const standardField = field as StandardFieldStructure;
      return (
        <div className="space-y-2">
          <div className="flex items-start justify-between">
            <div className="flex-1">
              {Array.isArray(standardField.value) ? (
                <ul className="list-disc list-inside space-y-1">
                  {standardField.value.map((item, idx) => (
                    <li key={idx} className="text-sm">{String(item)}</li>
                  ))}
                </ul>
              ) : typeof standardField.value === 'object' ? (
                <pre className="text-xs bg-muted p-2 rounded overflow-x-auto">
                  {JSON.stringify(standardField.value, null, 2)}
                </pre>
              ) : (
                <span className="text-sm">{String(standardField.value)}</span>
              )}
            </div>
            <div className="flex items-center gap-2 ml-2">
              <Badge variant={standardField.confidence > 75 ? 'default' : 'secondary'}>
                {standardField.confidence}% confidence
              </Badge>
              <Badge variant="outline">{standardField.dataSource}</Badge>
            </div>
          </div>
          
          {standardField.summary && (
            <p className="text-xs text-muted-foreground">{standardField.summary}</p>
          )}
          
          {showMetadata && standardField.metadata?.sourceQuotes && standardField.metadata.sourceQuotes.length > 0 && (
            <Collapsible>
              <CollapsibleTrigger className="text-xs text-blue-600 hover:underline flex items-center gap-1">
                <Brain className="w-3 h-3" />
                View {standardField.metadata.sourceQuotes.length} source quote(s)
              </CollapsibleTrigger>
              <CollapsibleContent className="mt-2 space-y-2">
                {standardField.metadata.sourceQuotes.map((quote, idx) => (
                  <div key={idx} className="bg-muted p-2 rounded text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-medium">{quote.speaker}</span>
                      <span className="text-muted-foreground">{quote.timestamp}</span>
                    </div>
                    <p className="italic">"{quote.quote}"</p>
                    <p className="text-muted-foreground">{quote.reason}</p>
                  </div>
                ))}
              </CollapsibleContent>
            </Collapsible>
          )}
        </div>
      );
    }
    
    // Fallback for non-standard fields
    if (typeof field === 'object') {
      return (
        <pre className="text-xs bg-muted p-2 rounded overflow-x-auto">
          {JSON.stringify(field, null, 2)}
        </pre>
      );
    }
    
    return <span className="text-sm">{String(field)}</span>;
  };

  const renderStep = (step: AnalysisStep) => {
    const isExpanded = expandedSteps.includes(step.step);
    
    return (
      <Card key={step.step} className="overflow-hidden">
        <CardHeader 
          className="cursor-pointer"
          onClick={() => toggleStep(step.step)}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
              {getStepIcon(step.step)}
              <CardTitle className="text-lg">{getStepTitle(step.step)}</CardTitle>
            </div>
            <div className="flex items-center gap-2">
              {step.isComplete ? (
                <Badge variant="default" className="flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  Complete
                </Badge>
              ) : (
                <Badge variant="secondary" className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  In Progress
                </Badge>
              )}
              {step.errors && step.errors.length > 0 && (
                <Badge variant="destructive" className="flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" />
                  {step.errors.length} Error(s)
                </Badge>
              )}
            </div>
          </div>
          {step.completedAt && (
            <CardDescription>
              Completed {format(new Date(step.completedAt), 'PPp')}
            </CardDescription>
          )}
        </CardHeader>
        
        {isExpanded && (
          <CardContent className="space-y-4">
            {step.errors && step.errors.length > 0 && (
              <div className="bg-destructive/10 border border-destructive/20 rounded p-3">
                <h4 className="text-sm font-medium text-destructive mb-2">Errors:</h4>
                <ul className="list-disc list-inside space-y-1">
                  {step.errors.map((error, idx) => (
                    <li key={idx} className="text-xs text-destructive">{error}</li>
                  ))}
                </ul>
              </div>
            )}
            
            {step.fields && Object.keys(step.fields).length > 0 ? (
              <div className="space-y-4">
                {Object.entries(step.fields).map(([fieldName, fieldValue]) => (
                  <div key={fieldName} className="border-l-2 border-muted pl-4">
                    <h4 className="text-sm font-medium mb-2 capitalize">
                      {fieldName.replace(/([A-Z])/g, ' $1').trim()}
                    </h4>
                    {renderFieldValue(fieldValue)}
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-muted-foreground text-sm">No data available for this step</p>
            )}
            
            {editable && onUpdateStep && (
              <div className="pt-4 border-t">
                <Button 
                  size="sm" 
                  variant="outline"
                  onClick={() => onUpdateStep(step.step, step.fields)}
                >
                  Edit Step {step.step}
                </Button>
              </div>
            )}
          </CardContent>
        )}
      </Card>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold">General Analysis</h2>
          <p className="text-muted-foreground">
            Meeting ID: {analysis.meetingId} | 
            Analyzed: {format(new Date(analysis.analyzedAt), 'PPp')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge>{analysis.aiProvider}</Badge>
          <Badge variant="outline">{analysis.aiModel}</Badge>
        </div>
      </div>

      {/* Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="steps">Step Analysis</TabsTrigger>
          <TabsTrigger value="raw">Raw Output</TabsTrigger>
        </TabsList>

        {/* Overview Tab */}
        <TabsContent value="overview" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Analysis Summary</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <p className="text-sm font-medium text-muted-foreground">Participants</p>
                  <p className="text-lg font-bold">{analysis.participants.length}</p>
                </div>
                {analysis.duration && (
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Duration</p>
                    <p className="text-lg font-bold">{Math.round(analysis.duration / 60)} min</p>
                  </div>
                )}
                {analysis.analysisMetadata?.confidenceScore && (
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Confidence</p>
                    <p className="text-lg font-bold">{analysis.analysisMetadata.confidenceScore}%</p>
                  </div>
                )}
                {analysis.analysisMetadata?.totalProcessingTime && (
                  <div>
                    <p className="text-sm font-medium text-muted-foreground">Processing Time</p>
                    <p className="text-lg font-bold">
                      {Math.round(analysis.analysisMetadata.totalProcessingTime / 1000)}s
                    </p>
                  </div>
                )}
              </div>
              
              {/* Participants List */}
              <div className="mt-4 pt-4 border-t">
                <p className="text-sm font-medium mb-2">Participants:</p>
                <div className="flex flex-wrap gap-2">
                  {analysis.participants.map((participant, idx) => (
                    <Badge key={idx} variant="secondary">{participant}</Badge>
                  ))}
                </div>
              </div>
              
              {/* Warnings */}
              {analysis.analysisMetadata?.warnings && analysis.analysisMetadata.warnings.length > 0 && (
                <div className="mt-4 pt-4 border-t">
                  <p className="text-sm font-medium mb-2 text-amber-600">Warnings:</p>
                  <ul className="space-y-1">
                    {analysis.analysisMetadata.warnings.map((warning, idx) => (
                      <li key={idx} className="text-xs text-amber-600">{warning}</li>
                    ))}
                  </ul>
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Steps Tab */}
        <TabsContent value="steps" className="space-y-4">
          {analysis.steps.slice(0, 3).map(step => renderStep(step))}
        </TabsContent>

        {/* Raw Output Tab */}
        <TabsContent value="raw">
          <Card>
            <CardHeader>
              <CardTitle>Raw Analysis Output</CardTitle>
              <CardDescription>Complete JSON structure of the analysis</CardDescription>
            </CardHeader>
            <CardContent>
              <pre className="text-xs bg-muted p-4 rounded overflow-x-auto max-h-[600px] overflow-y-auto">
                {analysis.rawAnalysisOutput || JSON.stringify(analysis, null, 2)}
              </pre>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}