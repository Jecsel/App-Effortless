// Team Structure component for operational insights
import { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Users } from 'lucide-react';
import { AIFieldIndicator } from '@/components/ui/ai-field-indicator';
import { queryClient } from '@/lib/queryClient';
import type { TeamStructure } from '../../../../shared/types/operationalAnalysis';

interface TeamStructureSectionProps {
  data: TeamStructure;
  onChange: (data: TeamStructure) => void;
  isLoading?: boolean;
  aiSuggestions?: TeamStructure;
  shareToken?: string;
}

export function TeamStructureSection({
  data,
  onChange,
  isLoading = false,
  aiSuggestions,
  shareToken
}: TeamStructureSectionProps) {
  const [localData, setLocalData] = useState<TeamStructure>(data);

  useEffect(() => {
    setLocalData(data);
  }, [data]);

  const handleFieldChange = (field: keyof TeamStructure, value: any) => {
    const updated = { ...localData, [field]: value };
    setLocalData(updated);
    onChange(updated);
  };

  const hasAiSuggestion = (field: keyof TeamStructure) => {
    return aiSuggestions?.[field] !== undefined && aiSuggestions[field] !== localData[field];
  };

  const getConfidenceForField = (field: keyof TeamStructure): number => {
    if (field === 'totalEmployees') {
      return aiSuggestions?.confidence || 0;
    }
    return aiSuggestions?.confidence || 0;
  };

  return (
    <Card className="w-full">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-blue-600" />
          <CardTitle className="text-lg">Team Structure</CardTitle>
        </div>
        <CardDescription>
          Tell us about your current team setup
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Total Full-time Team */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Label htmlFor="totalEmployees" className="text-sm font-medium">
              Total Full-time Team (Office and On-site)
            </Label>
            {hasAiSuggestion('totalEmployees') && (
              <AIFieldIndicator 
                hasAnalysis={true}
                confidence={getConfidenceForField('totalEmployees')}
                evidence={aiSuggestions?.evidence || []}
                shareToken={shareToken}
                fieldPath="operationalInsights.teamStructure.totalEmployees"
                fieldName="Total Full-time Team"
                currentValue={String(localData.totalEmployees || '')}
                onVersionRestored={() => {
                  if (shareToken) {
                    queryClient.invalidateQueries({ queryKey: [`/api/shared-workflow/${shareToken}/step/3/data`] });
                  }
                }}
              />
            )}
          </div>
          <Input
            id="totalEmployees"
            type="number"
            min="0"
            value={localData.totalEmployees || ''}
            onChange={(e) => handleFieldChange('totalEmployees', parseInt(e.target.value) || 0)}
            placeholder="1"
            className="max-w-xs"
            disabled={isLoading}
          />
        </div>

        {/* Describe your team */}
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Label htmlFor="otherTeamDetails" className="text-sm font-medium">
              Describe your team
            </Label>
            {hasAiSuggestion('otherTeamDetails') && (
              <AIFieldIndicator 
                hasAnalysis={true}
                confidence={getConfidenceForField('otherTeamDetails')}
                evidence={aiSuggestions?.evidence || []}
                shareToken={shareToken}
                fieldPath="operationalInsights.teamStructure.otherTeamDetails"
                fieldName="Team Details"
                currentValue={localData.otherTeamDetails || ''}
                onVersionRestored={() => {
                  if (shareToken) {
                    queryClient.invalidateQueries({ queryKey: [`/api/shared-workflow/${shareToken}/step/3/data`] });
                  }
                }}
              />
            )}
          </div>
          <div className="text-xs text-muted-foreground mb-2">
            (roles, specializations, remote work arrangements, etc.)
          </div>
          <Textarea
            id="otherTeamDetails"
            value={localData.otherTeamDetails || ''}
            onChange={(e) => handleFieldChange('otherTeamDetails', e.target.value)}
            placeholder="Describe key roles, specializations, remote/hybrid arrangements, or other relevant team details..."
            className="min-h-[100px]"
            disabled={isLoading}
          />
        </div>

        {/* AI Analysis Evidence */}
        {aiSuggestions?.evidence && aiSuggestions.evidence.length > 0 && (
          <div className="mt-4 p-3 bg-blue-50 dark:bg-blue-950/20 rounded-md">
            <div className="text-sm font-medium text-blue-900 dark:text-blue-100 mb-2">
              AI Analysis Evidence
            </div>
            <div className="space-y-1">
              {aiSuggestions.evidence.map((quote: string, index: number) => (
                <div key={index} className="text-xs text-blue-800 dark:text-blue-200 italic">
                  "{quote}"
                </div>
              ))}
            </div>
            {aiSuggestions.confidence && (
              <Badge variant="outline" className="mt-2 text-xs">
                Confidence: {Math.round(aiSuggestions.confidence * 100)}%
              </Badge>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}