import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Edit3, Save, RotateCcw, Loader2, Sparkles } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";

interface SalesAnalysisResult {
  currentChallenges: {
    challenges: string[];
    confidenceScore: number;
    keyQuotes: string[];
  };
  companyValues: {
    values: string[];
    confidenceScore: number;
    keyQuotes: string[];
  };
  roleSpecifications: {
    coreOutcomes: string[];
    kpis: string[];
    reportingStructure: string;
    communicationCadence: string;
    growthPath: string;
    confidenceScore: number;
    keyQuotes: string[];
  };
  jobDescription: {
    positionTitle: string;
    companyContext: string;
    primaryResponsibilities: string[];
    requiredQualifications: string[];
    preferredQualifications: string[];
    performanceExpectations: string[];
    confidenceScore: number;
    keyQuotes: string[];
  };
  talentProfile: {
    technicalSkills: Array<{skill: string; proficiencyLevel: string}>;
    industryExperience: string[];
    personalityTraits: string[];
    workStylePreferences: string[];
    learningAgilityRequirements: string[];
    confidenceScore: number;
    keyQuotes: string[];
  };
  overallConfidence: number;
  missingInformation: string[];
}

interface EditAnalysisModalProps {
  isOpen: boolean;
  onClose: () => void;
  meetingId: number;
  meetingTitle: string;
  initialAnalysis: SalesAnalysisResult;
  onUpdated: () => void;
}

export function EditAnalysisModal({ 
  isOpen, 
  onClose, 
  meetingId, 
  meetingTitle, 
  initialAnalysis,
  onUpdated 
}: EditAnalysisModalProps) {
  const [analysis, setAnalysis] = useState<SalesAnalysisResult>(initialAnalysis);
  const [isLoading, setIsLoading] = useState(false);
  const [isReanalyzing, setIsReanalyzing] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    setAnalysis(initialAnalysis);
  }, [initialAnalysis]);

  const updateArrayField = (section: keyof SalesAnalysisResult, field: string, value: string[]) => {
    setAnalysis(prev => ({
      ...prev,
      [section]: {
        ...prev[section],
        [field]: value
      }
    }));
  };

  const updateStringField = (section: keyof SalesAnalysisResult, field: string, value: string) => {
    setAnalysis(prev => ({
      ...prev,
      [section]: {
        ...prev[section],
        [field]: value
      }
    }));
  };

  const updateConfidenceScore = (section: keyof SalesAnalysisResult, score: number) => {
    setAnalysis(prev => ({
      ...prev,
      [section]: {
        ...prev[section],
        confidenceScore: Math.max(0, Math.min(100, score))
      }
    }));
  };

  const addArrayItem = (section: keyof SalesAnalysisResult, field: string) => {
    const currentArray = (analysis[section] as any)[field] as string[];
    updateArrayField(section, field, [...currentArray, ""]);
  };

  const removeArrayItem = (section: keyof SalesAnalysisResult, field: string, index: number) => {
    const currentArray = (analysis[section] as any)[field] as string[];
    updateArrayField(section, field, currentArray.filter((_, i) => i !== index));
  };

  const updateArrayItem = (section: keyof SalesAnalysisResult, field: string, index: number, value: string) => {
    const currentArray = (analysis[section] as any)[field] as string[];
    const newArray = [...currentArray];
    newArray[index] = value;
    updateArrayField(section, field, newArray);
  };

  const handleSave = async () => {
    setIsLoading(true);
    try {
      await apiRequest(`/api/sales-analysis/meetings/${meetingId}/update`, {
        method: 'PUT',
        body: JSON.stringify(analysis)
      });
      
      toast({
        title: "Analysis Updated",
        description: "Sales analysis has been successfully updated."
      });
      
      onUpdated();
      onClose();
    } catch (error) {
      toast({
        title: "Update Failed", 
        description: "Failed to update analysis. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleReanalyze = async () => {
    setIsReanalyzing(true);
    try {
      // Trigger new AI analysis
      const response = await fetch(`/api/sales-analysis/meetings/${meetingId}/reanalyze`, {
        method: 'POST'
      });
      
      if (!response.ok) {
        throw new Error('Failed to trigger reanalysis');
      }
      
      const newAnalysis = await response.json();
      setAnalysis(newAnalysis);
      
      toast({
        title: "Analysis Complete",
        description: "AI has generated a fresh analysis based on the transcript."
      });
      
      onUpdated();
    } catch (error) {
      toast({
        title: "Reanalysis Failed",
        description: "Failed to generate new analysis. Please try again.",
        variant: "destructive"
      });
    } finally {
      setIsReanalyzing(false);
    }
  };

  const ArrayEditor = ({ 
    title, 
    items, 
    onUpdate, 
    placeholder = "Enter item..." 
  }: { 
    title: string; 
    items: string[]; 
    onUpdate: (items: string[]) => void;
    placeholder?: string;
  }) => (
    <div className="space-y-2">
      <Label className="text-sm font-medium">{title}</Label>
      {items.map((item, index) => (
        <div key={index} className="flex gap-2">
          <Textarea
            value={item}
            onChange={(e) => {
              const newItems = [...items];
              newItems[index] = e.target.value;
              onUpdate(newItems);
            }}
            placeholder={placeholder}
            rows={2}
            className="flex-1"
          />
          <Button
            variant="outline"
            size="sm"
            onClick={() => onUpdate(items.filter((_, i) => i !== index))}
            className="mt-1"
          >
            ✕
          </Button>
        </div>
      ))}
      <Button
        variant="outline"
        size="sm"
        onClick={() => onUpdate([...items, ""])}
        className="w-full"
      >
        + Add {title.slice(0, -1)}
      </Button>
    </div>
  );

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-hidden">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Edit3 className="h-5 w-5" />
            Edit Analysis: {meetingTitle}
          </DialogTitle>
        </DialogHeader>
        
        <div className="flex gap-2 mb-4">
          <Button
            onClick={handleSave}
            disabled={isLoading}
            className="flex items-center gap-2"
          >
            {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            Save Changes
          </Button>
          <Button
            onClick={handleReanalyze}
            disabled={isReanalyzing}
            variant="outline"
            className="flex items-center gap-2"
          >
            {isReanalyzing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
            Re-analyze with AI
          </Button>
        </div>

        <ScrollArea className="max-h-[calc(90vh-180px)]">
          <div className="space-y-6 pr-4">
            
            {/* Current Challenges */}
            <div className="border rounded-lg p-4">
              <div className="flex justify-between items-center mb-3">
                <h3 className="text-lg font-semibold">Current Challenges</h3>
                <div className="flex items-center gap-2">
                  <Label className="text-sm">Confidence:</Label>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    value={analysis.currentChallenges.confidenceScore}
                    onChange={(e) => updateConfidenceScore('currentChallenges', parseInt(e.target.value))}
                    className="w-20"
                  />
                  <span className="text-sm text-muted-foreground">%</span>
                </div>
              </div>
              
              <ArrayEditor
                title="Challenges"
                items={analysis.currentChallenges.challenges}
                onUpdate={(items) => updateArrayField('currentChallenges', 'challenges', items)}
                placeholder="Describe a business challenge..."
              />
              
              <Separator className="my-4" />
              
              <ArrayEditor
                title="Key Quotes"
                items={analysis.currentChallenges.keyQuotes}
                onUpdate={(items) => updateArrayField('currentChallenges', 'keyQuotes', items)}
                placeholder="Enter supporting quote from transcript..."
              />
            </div>

            {/* Company Values */}
            <div className="border rounded-lg p-4">
              <div className="flex justify-between items-center mb-3">
                <h3 className="text-lg font-semibold">Company Values</h3>
                <div className="flex items-center gap-2">
                  <Label className="text-sm">Confidence:</Label>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    value={analysis.companyValues.confidenceScore}
                    onChange={(e) => updateConfidenceScore('companyValues', parseInt(e.target.value))}
                    className="w-20"
                  />
                  <span className="text-sm text-muted-foreground">%</span>
                </div>
              </div>
              
              <ArrayEditor
                title="Values"
                items={analysis.companyValues.values}
                onUpdate={(items) => updateArrayField('companyValues', 'values', items)}
                placeholder="Describe a company value..."
              />
              
              <Separator className="my-4" />
              
              <ArrayEditor
                title="Key Quotes"
                items={analysis.companyValues.keyQuotes}
                onUpdate={(items) => updateArrayField('companyValues', 'keyQuotes', items)}
                placeholder="Enter supporting quote from transcript..."
              />
            </div>

            {/* Role Specifications */}
            <div className="border rounded-lg p-4">
              <div className="flex justify-between items-center mb-3">
                <h3 className="text-lg font-semibold">Role Specifications</h3>
                <div className="flex items-center gap-2">
                  <Label className="text-sm">Confidence:</Label>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    value={analysis.roleSpecifications.confidenceScore}
                    onChange={(e) => updateConfidenceScore('roleSpecifications', parseInt(e.target.value))}
                    className="w-20"
                  />
                  <span className="text-sm text-muted-foreground">%</span>
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                  <Label className="text-sm font-medium">Reporting Structure</Label>
                  <Textarea
                    value={analysis.roleSpecifications.reportingStructure}
                    onChange={(e) => updateStringField('roleSpecifications', 'reportingStructure', e.target.value)}
                    placeholder="Describe reporting structure..."
                    rows={3}
                  />
                </div>
                <div>
                  <Label className="text-sm font-medium">Communication Cadence</Label>
                  <Textarea
                    value={analysis.roleSpecifications.communicationCadence}
                    onChange={(e) => updateStringField('roleSpecifications', 'communicationCadence', e.target.value)}
                    placeholder="Describe communication frequency..."
                    rows={3}
                  />
                </div>
              </div>
              
              <div className="mb-4">
                <Label className="text-sm font-medium">Growth Path</Label>
                <Textarea
                  value={analysis.roleSpecifications.growthPath}
                  onChange={(e) => updateStringField('roleSpecifications', 'growthPath', e.target.value)}
                  placeholder="Describe role evolution and growth opportunities..."
                  rows={3}
                />
              </div>
              
              <ArrayEditor
                title="Core Outcomes"
                items={analysis.roleSpecifications.coreOutcomes}
                onUpdate={(items) => updateArrayField('roleSpecifications', 'coreOutcomes', items)}
                placeholder="Enter a core outcome or deliverable..."
              />
              
              <Separator className="my-4" />
              
              <ArrayEditor
                title="KPIs"
                items={analysis.roleSpecifications.kpis}
                onUpdate={(items) => updateArrayField('roleSpecifications', 'kpis', items)}
                placeholder="Enter a measurable KPI..."
              />
            </div>

            {/* Job Description */}
            <div className="border rounded-lg p-4">
              <div className="flex justify-between items-center mb-3">
                <h3 className="text-lg font-semibold">Job Description</h3>
                <div className="flex items-center gap-2">
                  <Label className="text-sm">Confidence:</Label>
                  <Input
                    type="number"
                    min="0"
                    max="100"
                    value={analysis.jobDescription.confidenceScore}
                    onChange={(e) => updateConfidenceScore('jobDescription', parseInt(e.target.value))}
                    className="w-20"
                  />
                  <span className="text-sm text-muted-foreground">%</span>
                </div>
              </div>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                <div>
                  <Label className="text-sm font-medium">Position Title</Label>
                  <Input
                    value={analysis.jobDescription.positionTitle}
                    onChange={(e) => updateStringField('jobDescription', 'positionTitle', e.target.value)}
                    placeholder="Enter job title..."
                  />
                </div>
                <div>
                  <Label className="text-sm font-medium">Company Context</Label>
                  <Textarea
                    value={analysis.jobDescription.companyContext}
                    onChange={(e) => updateStringField('jobDescription', 'companyContext', e.target.value)}
                    placeholder="Describe the company background..."
                    rows={3}
                  />
                </div>
              </div>
              
              <ArrayEditor
                title="Primary Responsibilities"
                items={analysis.jobDescription.primaryResponsibilities}
                onUpdate={(items) => updateArrayField('jobDescription', 'primaryResponsibilities', items)}
                placeholder="Enter a primary responsibility..."
              />
              
              <Separator className="my-4" />
              
              <ArrayEditor
                title="Required Qualifications"
                items={analysis.jobDescription.requiredQualifications}
                onUpdate={(items) => updateArrayField('jobDescription', 'requiredQualifications', items)}
                placeholder="Enter a required qualification..."
              />
              
              <Separator className="my-4" />
              
              <ArrayEditor
                title="Preferred Qualifications"
                items={analysis.jobDescription.preferredQualifications}
                onUpdate={(items) => updateArrayField('jobDescription', 'preferredQualifications', items)}
                placeholder="Enter a preferred qualification..."
              />
            </div>

            {/* Overall Settings */}
            <div className="border rounded-lg p-4">
              <h3 className="text-lg font-semibold mb-3">Overall Assessment</h3>
              
              <div className="mb-4">
                <Label className="text-sm font-medium">Overall Confidence Score</Label>
                <Input
                  type="number"
                  min="0"
                  max="100"
                  value={analysis.overallConfidence}
                  onChange={(e) => setAnalysis(prev => ({
                    ...prev,
                    overallConfidence: Math.max(0, Math.min(100, parseInt(e.target.value)))
                  }))}
                  className="w-32"
                />
              </div>
              
              <ArrayEditor
                title="Missing Information"
                items={analysis.missingInformation}
                onUpdate={(items) => setAnalysis(prev => ({ ...prev, missingInformation: items }))}
                placeholder="What information is missing or unclear..."
              />
            </div>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}