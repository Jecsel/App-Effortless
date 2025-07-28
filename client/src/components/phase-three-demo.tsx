import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { IndustryAdaptiveForm } from './industry-adaptive-form';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  Settings, 
  Zap, 
  Wrench, 
  Hammer, 
  Palette, 
  Building2, 
  ArrowRight,
  CheckCircle,
  Sparkles,
  Target
} from 'lucide-react';

interface PhaseThreeDemoProps {
  meetingId: number;
  meetingTitle?: string;
  initialData?: any;
  onComplete: (results: any) => void;
}

const INDUSTRY_ICONS: Record<string, JSX.Element> = {
  'Electrical Services': <Zap className="h-6 w-6" />,
  'Plumbing Services': <Wrench className="h-6 w-6" />,
  'Construction': <Hammer className="h-6 w-6" />,
  'Marketing Agency': <Palette className="h-6 w-6" />,
  'Other': <Building2 className="h-6 w-6" />
};

export function PhaseThreeDemo({
  meetingId,
  meetingTitle,
  initialData,
  onComplete
}: PhaseThreeDemoProps) {
  const [selectedIndustry, setSelectedIndustry] = useState<string>('');
  const [showAdaptiveForm, setShowAdaptiveForm] = useState(false);
  
  // Get available industries
  const { data: industriesData, isLoading: isLoadingIndustries } = useQuery({
    queryKey: ['/api/industry-adaptation/industries'],
    staleTime: 15 * 60 * 1000, // Cache for 15 minutes
  });

  const handleIndustrySelect = (industry: string) => {
    setSelectedIndustry(industry);
    setShowAdaptiveForm(true);
  };

  const handleFormComplete = (formData: any) => {
    onComplete({
      ...formData,
      phaseThreeFeatures: {
        industrySpecificFields: true,
        adaptiveUI: true,
        industryAnalysis: true,
        customValidation: true
      }
    });
  };

  if (!showAdaptiveForm) {
    return (
      <div className="w-full max-w-6xl mx-auto space-y-8">
        {/* Phase 3 Introduction */}
        <Card className="border-green-200 bg-gradient-to-r from-green-50 via-blue-50 to-purple-50">
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="relative">
                <Settings className="h-10 w-10 text-green-600" />
                <Sparkles className="h-5 w-5 text-purple-500 absolute -top-1 -right-1 animate-pulse" />
              </div>
              <div>
                <CardTitle className="text-2xl">Phase 3: Industry Adaptation</CardTitle>
                <p className="text-gray-600 mt-1">
                  Dynamic form customization based on specific industry requirements and best practices
                </p>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
              <div className="text-center">
                <Target className="h-8 w-8 text-green-600 mx-auto mb-2" />
                <h3 className="font-semibold text-gray-900">Industry-Specific Fields</h3>
                <p className="text-sm text-gray-600">
                  Custom fields, validation, and terminology for each industry
                </p>
              </div>
              <div className="text-center">
                <Settings className="h-8 w-8 text-blue-600 mx-auto mb-2" />
                <h3 className="font-semibold text-gray-900">Adaptive UI</h3>
                <p className="text-sm text-gray-600">
                  Industry-themed colors, icons, and user experience
                </p>
              </div>
              <div className="text-center">
                <Sparkles className="h-8 w-8 text-purple-600 mx-auto mb-2" />
                <h3 className="font-semibold text-gray-900">Smart Analysis</h3>
                <p className="text-sm text-gray-600">
                  Industry-specific AI analysis and business insights
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Industry Selection */}
        <Card>
          <CardHeader>
            <CardTitle className="text-xl">Select Your Industry</CardTitle>
            <p className="text-gray-600">
              Choose your industry to see how the form adapts with industry-specific fields, 
              terminology, and insights tailored to your business type.
            </p>
          </CardHeader>
          <CardContent>
            {isLoadingIndustries ? (
              <div className="flex items-center justify-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                <span className="ml-2">Loading industries...</span>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {industriesData?.data?.industries?.map((industry: any) => (
                  <Card 
                    key={industry.industryType}
                    className="cursor-pointer hover:shadow-lg transition-all duration-200 border-2 hover:border-blue-300"
                    onClick={() => handleIndustrySelect(industry.industryType)}
                  >
                    <CardContent className="p-6 text-center">
                      <div 
                        className="p-4 rounded-full mx-auto mb-4 w-fit"
                        style={{ 
                          backgroundColor: industry.primaryColor + '20',
                          color: industry.primaryColor
                        }}
                      >
                        {INDUSTRY_ICONS[industry.industryType] || INDUSTRY_ICONS['Other']}
                      </div>
                      <h3 className="font-semibold text-gray-900 mb-2">
                        {industry.displayName}
                      </h3>
                      <p className="text-sm text-gray-600 mb-3">
                        {industry.industryType}
                      </p>
                      <Badge 
                        style={{ 
                          backgroundColor: industry.primaryColor + '20',
                          color: industry.primaryColor,
                          borderColor: industry.primaryColor + '40'
                        }}
                      >
                        Specialized Form
                      </Badge>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Phase 3 Features Preview */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Industry Adaptations</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3">
                <li className="flex items-start gap-2">
                  <CheckCircle className="h-5 w-5 text-green-500 mt-0.5" />
                  <div>
                    <span className="font-medium text-sm">Custom Field Templates</span>
                    <p className="text-xs text-gray-600">Industry-specific fields with proper validation</p>
                  </div>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="h-5 w-5 text-green-500 mt-0.5" />
                  <div>
                    <span className="font-medium text-sm">Business Terminology</span>
                    <p className="text-xs text-gray-600">Industry-appropriate language and terms</p>
                  </div>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="h-5 w-5 text-green-500 mt-0.5" />
                  <div>
                    <span className="font-medium text-sm">Priority Field Ordering</span>
                    <p className="text-xs text-gray-600">High/medium/low priority based on industry needs</p>
                  </div>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="h-5 w-5 text-green-500 mt-0.5" />
                  <div>
                    <span className="font-medium text-sm">Industry Insights</span>
                    <p className="text-xs text-gray-600">Common challenges, opportunities, and best practices</p>
                  </div>
                </li>
              </ul>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Smart Features</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-3">
                <li className="flex items-start gap-2">
                  <CheckCircle className="h-5 w-5 text-blue-500 mt-0.5" />
                  <div>
                    <span className="font-medium text-sm">Adaptive UI Themes</span>
                    <p className="text-xs text-gray-600">Industry-specific colors and visual styling</p>
                  </div>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="h-5 w-5 text-blue-500 mt-0.5" />
                  <div>
                    <span className="font-medium text-sm">Industry-Specific Analysis</span>
                    <p className="text-xs text-gray-600">AI analysis tailored to industry context</p>
                  </div>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="h-5 w-5 text-blue-500 mt-0.5" />
                  <div>
                    <span className="font-medium text-sm">Custom Validation Rules</span>
                    <p className="text-xs text-gray-600">Industry-appropriate field validation</p>
                  </div>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle className="h-5 w-5 text-blue-500 mt-0.5" />
                  <div>
                    <span className="font-medium text-sm">Contextual Help</span>
                    <p className="text-xs text-gray-600">Industry-specific field explanations and guidance</p>
                  </div>
                </li>
              </ul>
            </CardContent>
          </Card>
        </div>

        {/* Manual Industry Selection */}
        <Card className="bg-gray-50">
          <CardContent className="p-6">
            <div className="flex flex-col md:flex-row items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-1">
                  Or Select Industry Manually
                </h3>
                <p className="text-sm text-gray-600">
                  Choose from the dropdown to see industry-specific form adaptation
                </p>
              </div>
              
              <div className="flex items-center gap-3 min-w-[300px]">
                <Select onValueChange={setSelectedIndustry}>
                  <SelectTrigger className="flex-1">
                    <SelectValue placeholder="Select an industry" />
                  </SelectTrigger>
                  <SelectContent>
                    {industriesData?.data?.industries?.map((industry: any) => (
                      <SelectItem key={industry.industryType} value={industry.industryType}>
                        {industry.displayName}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                
                <Button
                  onClick={() => selectedIndustry && handleIndustrySelect(selectedIndustry)}
                  disabled={!selectedIndustry}
                  className="min-w-[120px]"
                >
                  <ArrowRight className="h-4 w-4 mr-2" />
                  Adapt Form
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="w-full max-w-6xl mx-auto">
      {/* Back Button */}
      <div className="mb-4">
        <Button
          variant="outline"
          onClick={() => setShowAdaptiveForm(false)}
          className="mb-4"
        >
          ← Back to Industry Selection
        </Button>
      </div>

      {/* Industry Adaptive Form */}
      <IndustryAdaptiveForm
        industryType={selectedIndustry}
        meetingId={meetingId}
        onComplete={handleFormComplete}
        initialData={initialData}
      />
    </div>
  );
}