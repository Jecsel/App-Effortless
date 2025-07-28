import { useState, useEffect } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { 
  Building2, 
  Zap, 
  Wrench, 
  Hammer, 
  Palette, 
  CheckCircle, 
  Star,
  Info,
  AlertCircle,
  Lightbulb
} from 'lucide-react';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';

interface IndustryAdaptiveFormProps {
  industryType: string;
  meetingId: number;
  onComplete: (formData: any) => void;
  initialData?: any;
}

interface IndustryFieldTemplate {
  field: string;
  label: string;
  type: 'text' | 'textarea' | 'select' | 'number' | 'boolean';
  required: boolean;
  priority: 'high' | 'medium' | 'low';
  industrySpecific: boolean;
  placeholder?: string;
  options?: string[];
  helpText?: string;
}

const getIndustryIcon = (industryType: string) => {
  switch (industryType) {
    case 'Electrical Services': return <Zap className="h-6 w-6" />;
    case 'Plumbing Services': return <Wrench className="h-6 w-6" />;
    case 'Construction': return <Hammer className="h-6 w-6" />;
    case 'Marketing Agency': return <Palette className="h-6 w-6" />;
    default: return <Building2 className="h-6 w-6" />;
  }
};

export function IndustryAdaptiveForm({
  industryType,
  meetingId,
  onComplete,
  initialData = {}
}: IndustryAdaptiveFormProps) {
  const [formData, setFormData] = useState<Record<string, any>>(initialData);
  const [completedFields, setCompletedFields] = useState<Set<string>>(new Set());
  const [industryAnalysis, setIndustryAnalysis] = useState<any>(null);
  const { toast } = useToast();

  // Get industry adaptation configuration
  const { data: adaptationData, isLoading: isLoadingAdaptation } = useQuery({
    queryKey: [`/api/industry-adaptation/adapt/${industryType}`],
    staleTime: 10 * 60 * 1000, // Cache for 10 minutes
  });

  // Industry-specific analysis mutation
  const industryAnalysisMutation = useMutation({
    mutationFn: async (analysisType: string) => {
      return await apiRequest(`/api/industry-adaptation/analyze/${industryType}/${meetingId}`, {
        method: 'POST',
        data: { analysisType }
      });
    },
    onSuccess: (response: any) => {
      if (response?.data) {
        setIndustryAnalysis(response.data);
        toast({
          title: "Industry Analysis Complete",
          description: `Generated ${industryType}-specific business insights.`,
        });
      }
    },
    onError: (error) => {
      console.error('Industry analysis failed:', error);
      toast({
        title: "Analysis Failed",
        description: "Using standard analysis instead.",
        variant: "destructive"
      });
    }
  });

  useEffect(() => {
    // Auto-trigger industry analysis
    if (meetingId && industryType && !industryAnalysis && !industryAnalysisMutation.isPending) {
      industryAnalysisMutation.mutate('businessOverview');
    }
  }, [meetingId, industryType, industryAnalysis, industryAnalysisMutation]);

  const handleFieldChange = (fieldName: string, value: string) => {
    setFormData(prev => ({ ...prev, [fieldName]: value }));
    
    if (value.trim()) {
      setCompletedFields(prev => new Set([...Array.from(prev), fieldName]));
    } else {
      setCompletedFields(prev => {
        const newSet = new Set(Array.from(prev));
        newSet.delete(fieldName);
        return newSet;
      });
    }
  };

  const calculateProgress = () => {
    if (!adaptationData?.data?.fieldTemplates) return 0;
    const totalFields = adaptationData?.data?.fieldTemplates?.length || 0;
    const completedCount = completedFields.size;
    return Math.round((completedCount / totalFields) * 100);
  };

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'high': return 'text-red-600 bg-red-50 border-red-200';
      case 'medium': return 'text-yellow-600 bg-yellow-50 border-yellow-200';
      case 'low': return 'text-green-600 bg-green-50 border-green-200';
      default: return 'text-gray-600 bg-gray-50 border-gray-200';
    }
  };

  const renderField = (template: IndustryFieldTemplate) => {
    const fieldValue = formData[template.field] || '';
    const isCompleted = completedFields.has(template.field);

    return (
      <div key={template.field} className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <label className="text-sm font-medium text-gray-900">
              {template.label}
              {template.required && <span className="text-red-500 ml-1">*</span>}
            </label>
            {isCompleted && <CheckCircle className="h-4 w-4 text-green-500" />}
          </div>
          <div className="flex gap-1">
            <Badge 
              variant="outline" 
              className={`text-xs ${getPriorityColor(template.priority)}`}
            >
              {template.priority}
            </Badge>
            {template.industrySpecific && (
              <Badge variant="outline" className="text-xs bg-purple-50 text-purple-700 border-purple-200">
                <Star className="h-3 w-3 mr-1" />
                Industry Specific
              </Badge>
            )}
          </div>
        </div>

        {template.helpText && (
          <div className="flex items-start gap-2 p-2 bg-blue-50 rounded-lg border border-blue-200">
            <Info className="h-4 w-4 text-blue-600 mt-0.5 flex-shrink-0" />
            <p className="text-xs text-blue-700">{template.helpText}</p>
          </div>
        )}

        {template.type === 'text' && (
          <Input
            value={fieldValue}
            onChange={(e) => handleFieldChange(template.field, e.target.value)}
            placeholder={template.placeholder}
            className="w-full"
          />
        )}

        {template.type === 'textarea' && (
          <Textarea
            value={fieldValue}
            onChange={(e) => handleFieldChange(template.field, e.target.value)}
            placeholder={template.placeholder}
            className="w-full min-h-[100px]"
            rows={4}
          />
        )}

        {template.type === 'select' && template.options && (
          <Select
            value={fieldValue}
            onValueChange={(value) => handleFieldChange(template.field, value)}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder={template.placeholder || 'Select an option'} />
            </SelectTrigger>
            <SelectContent>
              {template.options.map((option) => (
                <SelectItem key={option} value={option}>
                  {option}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>
    );
  };

  if (isLoadingAdaptation) {
    return (
      <Card className="w-full max-w-4xl mx-auto">
        <CardContent className="p-8">
          <div className="flex items-center justify-center space-x-2">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            <span className="text-lg">Loading {industryType} adaptation...</span>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!adaptationData || !adaptationData.data) {
    return (
      <Card className="w-full max-w-4xl mx-auto border-red-200">
        <CardContent className="p-8 text-center">
          <AlertCircle className="h-12 w-12 text-red-500 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-red-800 mb-2">
            Industry Adaptation Failed
          </h3>
          <p className="text-red-600">
            Unable to load {industryType} specific configuration. Using general form instead.
          </p>
        </CardContent>
      </Card>
    );
  }

  const { industryInfo, fieldTemplates, industryInsights } = adaptationData?.data || { 
    industryInfo: { displayName: '', primaryColor: '#6B7280', accentColor: '#9CA3AF' }, 
    fieldTemplates: [], 
    industryInsights: {} 
  };

  return (
    <div className="w-full max-w-6xl mx-auto space-y-6">
      {/* Industry Header */}
      <Card 
        className="border-2"
        style={{ 
          borderColor: industryInfo.primaryColor + '40',
          background: `linear-gradient(135deg, ${industryInfo.primaryColor}10, ${industryInfo.accentColor}10)`
        }}
      >
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div 
                className="p-3 rounded-full"
                style={{ 
                  backgroundColor: industryInfo.primaryColor + '20',
                  color: industryInfo.primaryColor
                }}
              >
                {getIndustryIcon(industryType)}
              </div>
              <div>
                <CardTitle className="text-2xl" style={{ color: industryInfo.primaryColor }}>
                  {industryInfo.displayName}
                </CardTitle>
                <p className="text-gray-600 mt-1">
                  Industry-specific form optimized for {industryType.toLowerCase()} businesses
                </p>
              </div>
            </div>
            <div className="text-right">
              <Badge 
                className="mb-2"
                style={{ 
                  backgroundColor: industryInfo.primaryColor + '20',
                  color: industryInfo.primaryColor,
                  borderColor: industryInfo.primaryColor + '40'
                }}
              >
                Phase 3: Industry Adaptation
              </Badge>
              <div className="flex items-center gap-2">
                <Progress value={calculateProgress()} className="w-32 h-2" />
                <span className="text-sm font-medium">{calculateProgress()}%</span>
              </div>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Industry Insights Panel */}
      {industryInsights && (
        <Card className="border-blue-200 bg-blue-50/30">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Lightbulb className="h-5 w-5 text-blue-600" />
              <CardTitle className="text-lg text-blue-800">
                {industryType} Industry Insights
              </CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              <div>
                <h4 className="font-medium text-sm text-gray-900 mb-2">Common Challenges</h4>
                <ul className="space-y-1">
                  {industryInsights.commonChallenges.slice(0, 3).map((challenge: string, index: number) => (
                    <li key={index} className="text-xs text-gray-700 flex items-start gap-1">
                      <span className="text-red-500 mt-1">•</span>
                      <span>{challenge}</span>
                    </li>
                  ))}
                </ul>
              </div>
              
              <div>
                <h4 className="font-medium text-sm text-gray-900 mb-2">Growth Opportunities</h4>
                <ul className="space-y-1">
                  {industryInsights.growthOpportunities.slice(0, 3).map((opportunity: string, index: number) => (
                    <li key={index} className="text-xs text-gray-700 flex items-start gap-1">
                      <span className="text-green-500 mt-1">•</span>
                      <span>{opportunity}</span>
                    </li>
                  ))}
                </ul>
              </div>
              
              <div>
                <h4 className="font-medium text-sm text-gray-900 mb-2">Key Metrics</h4>
                <ul className="space-y-1">
                  {industryInsights.keyMetrics.slice(0, 3).map((metric: string, index: number) => (
                    <li key={index} className="text-xs text-gray-700 flex items-start gap-1">
                      <span className="text-blue-500 mt-1">•</span>
                      <span>{metric}</span>
                    </li>
                  ))}
                </ul>
              </div>
              
              <div>
                <h4 className="font-medium text-sm text-gray-900 mb-2">Best Practices</h4>
                <ul className="space-y-1">
                  {industryInsights.bestPractices.slice(0, 3).map((practice: string, index: number) => (
                    <li key={index} className="text-xs text-gray-700 flex items-start gap-1">
                      <span className="text-purple-500 mt-1">•</span>
                      <span>{practice}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Adaptive Form Fields */}
      <Card>
        <CardHeader>
          <CardTitle className="text-xl">Industry-Specific Information</CardTitle>
          <p className="text-sm text-gray-600">
            Complete the fields below. Required fields are marked with * and industry-specific fields are highlighted.
          </p>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* High Priority Fields */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <Badge className="bg-red-100 text-red-700 border-red-200">High Priority</Badge>
              <span className="text-sm text-gray-600">Essential information for {industryType}</span>
            </div>
            <div className="space-y-6">
              {fieldTemplates
                .filter((template: IndustryFieldTemplate) => template.priority === 'high')
                .map(renderField)}
            </div>
          </div>

          <Separator />

          {/* Medium Priority Fields */}
          <div>
            <div className="flex items-center gap-2 mb-4">
              <Badge className="bg-yellow-100 text-yellow-700 border-yellow-200">Medium Priority</Badge>
              <span className="text-sm text-gray-600">Additional helpful information</span>
            </div>
            <div className="space-y-6">
              {fieldTemplates
                .filter((template: IndustryFieldTemplate) => template.priority === 'medium')
                .map(renderField)}
            </div>
          </div>

          <Separator />

          {/* Low Priority Fields */}
          {fieldTemplates.some((template: IndustryFieldTemplate) => template.priority === 'low') && (
            <div>
              <div className="flex items-center gap-2 mb-4">
                <Badge className="bg-green-100 text-green-700 border-green-200">Optional</Badge>
                <span className="text-sm text-gray-600">Nice to have information</span>
              </div>
              <div className="space-y-6">
                {fieldTemplates
                  .filter((template: IndustryFieldTemplate) => template.priority === 'low')
                  .map(renderField)}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Industry Analysis Results */}
      {industryAnalysis && (
        <Card className="border-purple-200 bg-purple-50/30">
          <CardHeader>
            <CardTitle className="text-lg text-purple-800">
              {industryType} Business Analysis
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              <div>
                <h4 className="font-medium text-sm text-gray-900 mb-2">Analysis</h4>
                <p className="text-sm text-gray-700">{industryAnalysis.analysis.analysis}</p>
              </div>
              
              {industryAnalysis.analysis.keyInsights && (
                <div>
                  <h4 className="font-medium text-sm text-gray-900 mb-2">Key Insights</h4>
                  <ul className="list-disc list-inside space-y-1">
                    {industryAnalysis.analysis.keyInsights.map((insight: string, index: number) => (
                      <li key={index} className="text-sm text-gray-700">{insight}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Completion Actions */}
      <Card 
        className="border-2"
        style={{ 
          borderColor: industryInfo.primaryColor + '40',
          background: `linear-gradient(135deg, ${industryInfo.primaryColor}10, ${industryInfo.accentColor}10)`
        }}
      >
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row items-center justify-between gap-4">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-1">
                {industryType} Form {calculateProgress()}% Complete
              </h3>
              <p className="text-sm text-gray-600">
                {completedFields.size} of {fieldTemplates.length} fields completed •
                Optimized for {industryType.toLowerCase()} businesses
              </p>
            </div>
            
            <Button
              onClick={() => onComplete({ 
                ...formData, 
                industryType,
                completedFields: Array.from(completedFields),
                industryAnalysis,
                completionPercentage: calculateProgress()
              })}
              disabled={calculateProgress() < 50}
              className="min-w-[160px]"
              style={{ 
                backgroundColor: industryInfo.primaryColor,
                color: 'white'
              }}
              size="lg"
            >
              <CheckCircle className="h-4 w-4 mr-2" />
              Complete {industryType} Setup
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}