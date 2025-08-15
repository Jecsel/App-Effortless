// Simplified Busy Impact Analysis component with 1-10 rating scale only
import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Slider } from '@/components/ui/slider';
import { 
  Clock, MessageSquare, CheckCircle, Target, 
  Users, TrendingUp, DollarSign, AlertTriangle, Info
} from 'lucide-react';
import { AIFieldIndicator } from '@/components/ui/ai-field-indicator';
import { cn } from '@/lib/utils';
import { 
  BusyImpactAnalysis,
  getScoreLevel
} from '../../../../shared/types/operationalAnalysis';

interface BusyImpactSectionProps {
  data: BusyImpactAnalysis;
  onChange: (data: BusyImpactAnalysis) => void;
  isLoading?: boolean;
  aiSuggestions?: BusyImpactAnalysis;
}

// Score visualization component
const ScoreDisplay = ({ score, label }: { score?: number; label: string }) => {
  if (!score) return null;
  const level = getScoreLevel(score);
  
  return (
    <div className={cn("p-3 rounded-lg border", level.bgColor)}>
      <div className="flex items-center justify-between mb-2">
        <span className="text-sm font-medium">{label}</span>
        <div className="flex items-center gap-2">
          <span className={cn("text-2xl font-bold", level.color)}>
            {score}
          </span>
          <span className="text-sm text-muted-foreground">/10</span>
        </div>
      </div>
      <Badge className={cn("text-xs", level.bgColor, level.color)} variant="secondary">
        {level.label}
      </Badge>
    </div>
  );
};

export function BusyImpactSection({
  data,
  onChange,
  isLoading = false,
  aiSuggestions
}: BusyImpactSectionProps) {
  const [localData, setLocalData] = useState<BusyImpactAnalysis>(data);

  useEffect(() => {
    setLocalData(data);
  }, [data]);

  const handleFieldChange = (field: keyof BusyImpactAnalysis, value: any) => {
    const updated = { ...localData, [field]: value };
    setLocalData(updated);
    onChange(updated);
  };

  const hasAiSuggestion = (field: keyof BusyImpactAnalysis) => {
    return aiSuggestions?.[field] !== undefined && aiSuggestions[field] !== localData[field];
  };

  const renderScoreSlider = (
    scoreField: keyof BusyImpactAnalysis,
    notesField: keyof BusyImpactAnalysis,
    label: string,
    icon: React.ReactNode,
    description: string,
    iconColor: string
  ) => {
    const scoreValue = (localData[scoreField] as number) || 5;
    const level = getScoreLevel(scoreValue);
    
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className={iconColor}>{icon}</div>
                <Label className="text-sm font-medium">{label}</Label>
                {hasAiSuggestion(scoreField) && (
                  <AIFieldIndicator 
                    hasAnalysis={true}
                    confidence={aiSuggestions?.confidence || 0}
                    evidence={aiSuggestions?.evidence || []}
                  />
                )}
              </div>
              <div className="flex items-center gap-2">
                <span className={cn("text-xl font-bold", level.color)}>
                  {scoreValue}
                </span>
                <Badge className={cn("text-xs", level.bgColor, level.color)} variant="secondary">
                  {level.label}
                </Badge>
              </div>
            </div>
            
            <p className="text-xs text-muted-foreground">{description}</p>
            
            <div className="px-3">
              <Slider
                value={[scoreValue]}
                onValueChange={([value]) => handleFieldChange(scoreField, value)}
                min={1}
                max={10}
                step={1}
                disabled={isLoading}
                className="w-full"
              />
              <div className="flex justify-between mt-1">
                <span className="text-xs text-muted-foreground">1 (Terrible)</span>
                <span className="text-xs text-muted-foreground">10 (Excellent)</span>
              </div>
            </div>
            
            <Textarea
              value={(localData[notesField] as string) || ''}
              onChange={(e) => handleFieldChange(notesField, e.target.value)}
              placeholder="Additional notes..."
              className="min-h-[60px]"
              disabled={isLoading}
            />
          </div>
        </CardContent>
      </Card>
    );
  };

  // Calculate average score
  const calculateAverage = () => {
    const scores = [
      localData.quoteResponseScore,
      localData.jobUpdateScore,
      localData.communicationScore,
      localData.projectCompletionScore,
      localData.resourceUtilizationScore,
      localData.customerSatisfactionScore,
      localData.revenueImpactScore,
      localData.teamStressScore
    ].filter(Boolean) as number[];
    
    if (scores.length === 0) return null;
    return Math.round(scores.reduce((a, b) => a + b, 0) / scores.length);
  };

  const averageScore = calculateAverage();

  return (
    <div className="w-full space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Business Impact Analysis</CardTitle>
          <CardDescription>
            Assess how operational factors affect your business performance on a scale of 1 (terrible) to 10 (excellent)
          </CardDescription>
        </CardHeader>
      </Card>

      <div className="grid gap-6">
        {/* Core Metrics */}
        {renderScoreSlider(
          'quoteResponseScore',
          'quoteResponseNotes',
          'Quote Response Times',
          <Clock className="h-4 w-4" />,
          'How quickly can you respond to customer inquiries and provide quotes?',
          'text-blue-600'
        )}
        
        {renderScoreSlider(
          'jobUpdateScore',
          'jobUpdateNotes',
          'Job Update Frequency',
          <MessageSquare className="h-4 w-4" />,
          'How often do you provide progress updates to your clients?',
          'text-green-600'
        )}
        
        {renderScoreSlider(
          'communicationScore',
          'communicationNotes',
          'Customer Communication Quality',
          <CheckCircle className="h-4 w-4" />,
          'How would you rate the quality of your customer communications?',
          'text-purple-600'
        )}
        
        {/* Additional Impact Metrics */}
        {renderScoreSlider(
          'projectCompletionScore',
          'projectCompletionNotes',
          'Project Completion Rate',
          <Target className="h-4 w-4" />,
          'How well do you deliver projects on time and within scope?',
          'text-amber-600'
        )}
        
        {renderScoreSlider(
          'resourceUtilizationScore',
          'resourceUtilizationNotes',
          'Resource Utilization',
          <Users className="h-4 w-4" />,
          'How efficiently are you using your team and resources?',
          'text-cyan-600'
        )}
        
        {renderScoreSlider(
          'customerSatisfactionScore',
          'customerSatisfactionNotes',
          'Customer Satisfaction Impact',
          <TrendingUp className="h-4 w-4" />,
          'How does being busy affect your customer satisfaction levels?',
          'text-emerald-600'
        )}
        
        {renderScoreSlider(
          'revenueImpactScore',
          'revenueImpactNotes',
          'Revenue Impact',
          <DollarSign className="h-4 w-4" />,
          'How does your current workload affect revenue potential?',
          'text-green-600'
        )}
        
        {renderScoreSlider(
          'teamStressScore',
          'teamStressNotes',
          'Team Stress Level',
          <AlertTriangle className="h-4 w-4" />,
          'What is the stress level of your team? (1 = extremely stressed, 10 = very relaxed)',
          'text-red-600'
        )}
      </div>

      {/* Overall Summary */}
      {averageScore && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Impact Summary</CardTitle>
            <CardDescription>Overall assessment of business impact areas</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <ScoreDisplay score={localData.quoteResponseScore} label="Quote Response" />
              <ScoreDisplay score={localData.jobUpdateScore} label="Job Updates" />
              <ScoreDisplay score={localData.communicationScore} label="Communication" />
              <ScoreDisplay score={localData.projectCompletionScore} label="Completion" />
              <ScoreDisplay score={localData.resourceUtilizationScore} label="Resources" />
              <ScoreDisplay score={localData.customerSatisfactionScore} label="Satisfaction" />
              <ScoreDisplay score={localData.revenueImpactScore} label="Revenue" />
              <ScoreDisplay score={localData.teamStressScore} label="Team Stress" />
            </div>
            
            {(() => {
              const level = getScoreLevel(averageScore);
              return (
                <div className={cn("p-4 rounded-lg border", level.bgColor)}>
                  <div className="flex items-center justify-between">
                    <span className="text-lg font-semibold">Overall Business Impact</span>
                    <div className="flex items-center gap-2">
                      <span className={cn("text-3xl font-bold", level.color)}>
                        {averageScore}
                      </span>
                      <span className="text-sm text-muted-foreground">/10</span>
                    </div>
                  </div>
                  <Badge className={cn("mt-2 text-sm", level.bgColor, level.color)} variant="secondary">
                    {level.label} Performance
                  </Badge>
                </div>
              );
            })()}
          </CardContent>
        </Card>
      )}

      {/* AI Analysis Evidence */}
      {aiSuggestions?.evidence && aiSuggestions.evidence.length > 0 && (
        <Card className="border-blue-200 dark:border-blue-800">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Info className="h-4 w-4 text-blue-600" />
              AI Analysis Evidence
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {aiSuggestions.evidence.map((quote: string, index: number) => (
                <div key={index} className="p-2 bg-blue-50 dark:bg-blue-950/20 rounded text-sm italic">
                  "{quote}"
                </div>
              ))}
            </div>
            {aiSuggestions.confidence && (
              <Badge variant="outline" className="mt-3">
                Confidence: {Math.round(aiSuggestions.confidence * 100)}%
              </Badge>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}