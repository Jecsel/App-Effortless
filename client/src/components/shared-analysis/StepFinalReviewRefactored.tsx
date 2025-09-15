// Step 6: Enhanced Final Review & Summary Component
import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { 
  CheckCircle2,
  Download,
  Share2,
  FileText,
  User,
  Building,
  Target,
  ClipboardList,
  TrendingUp,
  Calendar,
  Clock,
  Globe,
  Heart,
  Loader2,
  ChevronRight,
  Copy,
  Mail,
  Printer,
  Check
} from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { cn } from '@/lib/utils';

interface StepFinalReviewRefactoredProps {
  shareToken: string;
  workflowData: any;
  onDataChange: (data: any) => void;
  onComplete: () => void;
  onBack: () => void;
  isCompleting?: boolean;
}

interface SummarySection {
  icon: React.ReactNode;
  title: string;
  items: { label: string; value: string | React.ReactNode }[];
}

export function StepFinalReviewRefactored({
  shareToken,
  workflowData,
  onDataChange,
  onComplete,
  onBack,
  isCompleting = false
}: StepFinalReviewRefactoredProps) {
  const [activeTab, setActiveTab] = useState('summary');
  const [isCopied, setIsCopied] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const { toast } = useToast();

  // Parse workflow data into sections
  const summaryData = useMemo(() => {
    if (!workflowData) return null;

    const sections: SummarySection[] = [];

    // Personal Profile Section
    if (workflowData.step1) {
      const personalItems = [];
      if (workflowData.step1.fullName) personalItems.push({ label: 'Name', value: workflowData.step1.fullName });
      if (workflowData.step1.email) personalItems.push({ label: 'Email', value: workflowData.step1.email });
      if (workflowData.step1.mobile) personalItems.push({ label: 'Phone', value: workflowData.step1.mobile });
      if (workflowData.step1.personality) personalItems.push({ label: 'Personality', value: workflowData.step1.personality });
      if (workflowData.step1.passions) personalItems.push({ label: 'Passions', value: workflowData.step1.passions });
      
      if (personalItems.length > 0) {
        sections.push({
          icon: <User className="w-5 h-5" />,
          title: 'Personal Profile',
          items: personalItems
        });
      }
    }

    // Business Core Section
    if (workflowData.step2) {
      const businessItems = [];
      if (workflowData.step2.businessName) businessItems.push({ label: 'Business', value: workflowData.step2.businessName });
      if (workflowData.step2.industryType) businessItems.push({ label: 'Industry', value: workflowData.step2.industryType });
      if (workflowData.step2.businessDescription) businessItems.push({ label: 'Description', value: workflowData.step2.businessDescription });
      if (workflowData.step2.primaryClientTypes?.length) {
        businessItems.push({ 
          label: 'Client Types', 
          value: workflowData.step2.primaryClientTypes.join(', ') 
        });
      }
      if (workflowData.step2.coreCompanyValues?.length) {
        businessItems.push({ 
          label: 'Core Values', 
          value: (
            <div className="flex flex-wrap gap-1">
              {workflowData.step2.coreCompanyValues.map((value: string, idx: number) => (
                <Badge key={idx} variant="secondary" className="text-xs">
                  {value}
                </Badge>
              ))}
            </div>
          )
        });
      }
      
      if (businessItems.length > 0) {
        sections.push({
          icon: <Building className="w-5 h-5" />,
          title: 'Business Core',
          items: businessItems
        });
      }
    }

    // Operational Insights Section
    if (workflowData.step3) {
      const operationalItems = [];
      if (workflowData.step3.teamSize) operationalItems.push({ label: 'Team Size', value: `${workflowData.step3.teamSize} people` });
      if (workflowData.step3.businessRunningLength) operationalItems.push({ label: 'In Business', value: workflowData.step3.businessRunningLength });
      if (workflowData.step3.currentSoftwareTools?.length) {
        operationalItems.push({ 
          label: 'Software Tools', 
          value: workflowData.step3.currentSoftwareTools.join(', ') 
        });
      }
      if (workflowData.step3.currentChallenges?.length) {
        operationalItems.push({ 
          label: 'Key Challenges', 
          value: (
            <ul className="space-y-1 text-sm">
              {workflowData.step3.currentChallenges.slice(0, 3).map((challenge: string, idx: number) => (
                <li key={idx} className="flex items-start gap-1">
                  <span className="text-yellow-600 mt-0.5">•</span>
                  <span>{challenge}</span>
                </li>
              ))}
            </ul>
          )
        });
      }
      
      if (operationalItems.length > 0) {
        sections.push({
          icon: <TrendingUp className="w-5 h-5" />,
          title: 'Operational Insights',
          items: operationalItems
        });
      }
    }

    return sections;
  }, [workflowData]);

  // Parse objectives data
  const objectivesData = useMemo(() => {
    if (!workflowData?.step4?.coreObjectives) return [];
    
    return workflowData.step4.coreObjectives
      .filter((obj: any) => obj && typeof obj === 'object')
      .map((obj: any) => {
        if (obj.priorityStructure) {
          return {
            priority: obj.priorityStructure.keyPriority,
            responsibilities: obj.priorityStructure.coreResponsibilities || [],
            metrics: obj.priorityStructure.successMetrics || [],
            isApproved: obj.isApproved || false
          };
        } else if (obj.keyPriority) {
          return {
            priority: obj.keyPriority,
            responsibilities: obj.coreResponsibilities || [],
            metrics: obj.successMetrics || [],
            isApproved: false
          };
        }
        return null;
      })
      .filter(Boolean);
  }, [workflowData]);

  // Parse tasks data
  const tasksData = useMemo(() => {
    if (!workflowData?.step5?.keyTasks) return [];
    
    return workflowData.step5.keyTasks.map((task: any) => ({
      title: task.title,
      description: task.description,
      impactRating: task.impactRating || 5,
      effortRating: task.effortRating || 5,
      estimatedHours: task.estimatedHours,
      delegationScore: (task.impactRating || 5) - (task.effortRating || 5)
    }));
  }, [workflowData]);

  // Calculate statistics
  const stats = useMemo(() => {
    const totalObjectives = objectivesData.length;
    const approvedObjectives = objectivesData.filter((obj: any) => obj.isApproved).length;
    const totalTasks = tasksData.length;
    const delegateTasks = tasksData.filter((task: any) => task.delegationScore >= 1).length;
    const totalHours = tasksData.reduce((sum: number, task: any) => sum + (task.estimatedHours || 0), 0);
    
    return {
      totalObjectives,
      approvedObjectives,
      totalTasks,
      delegateTasks,
      totalHours,
      completionRate: totalObjectives > 0 ? (approvedObjectives / totalObjectives) * 100 : 0,
      delegationRate: totalTasks > 0 ? (delegateTasks / totalTasks) * 100 : 0
    };
  }, [objectivesData, tasksData]);

  const handleCopyToClipboard = async () => {
    const summaryText = generateTextSummary();
    try {
      await navigator.clipboard.writeText(summaryText);
      setIsCopied(true);
      toast({
        title: "Copied to clipboard",
        description: "The summary has been copied to your clipboard",
      });
      setTimeout(() => setIsCopied(false), 2000);
    } catch (error) {
      toast({
        title: "Copy failed",
        description: "Please try selecting and copying the text manually",
        variant: "destructive"
      });
    }
  };

  const generateTextSummary = () => {
    let text = "Virtual Assistant Role Analysis Summary\n";
    text += "=".repeat(50) + "\n\n";
    
    // Add personal info
    if (workflowData?.step1) {
      text += "PERSONAL PROFILE\n";
      text += "-".repeat(20) + "\n";
      if (workflowData.step1.fullName) text += `Name: ${workflowData.step1.fullName}\n`;
      if (workflowData.step1.email) text += `Email: ${workflowData.step1.email}\n`;
      if (workflowData.step1.mobile) text += `Phone: ${workflowData.step1.mobile}\n`;
      text += "\n";
    }
    
    // Add business info
    if (workflowData?.step2) {
      text += "BUSINESS INFORMATION\n";
      text += "-".repeat(20) + "\n";
      if (workflowData.step2.businessName) text += `Business: ${workflowData.step2.businessName}\n`;
      if (workflowData.step2.industryType) text += `Industry: ${workflowData.step2.industryType}\n`;
      if (workflowData.step2.businessDescription) text += `Description: ${workflowData.step2.businessDescription}\n`;
      text += "\n";
    }
    
    // Add objectives
    if (objectivesData.length > 0) {
      text += "CORE OBJECTIVES\n";
      text += "-".repeat(20) + "\n";
      objectivesData.forEach((obj: any, idx: number) => {
        text += `${idx + 1}. ${obj.priority}\n`;
        if (obj.responsibilities.length > 0) {
          text += "   Responsibilities:\n";
          obj.responsibilities.forEach((resp: string) => {
            text += `   • ${resp}\n`;
          });
        }
        text += "\n";
      });
    }
    
    // Add tasks
    if (tasksData.length > 0) {
      text += "KEY TASKS\n";
      text += "-".repeat(20) + "\n";
      tasksData.forEach((task: any, idx: number) => {
        text += `${idx + 1}. ${task.title}\n`;
        text += `   ${task.description}\n`;
        text += `   Impact: ${task.impactRating}/10 | Effort: ${task.effortRating}/10\n`;
        if (task.estimatedHours) text += `   Est. Hours: ${task.estimatedHours}/week\n`;
        text += "\n";
      });
    }
    
    return text;
  };

  const handleExportPDF = () => {
    setIsExporting(true);
    // For now, export as text file instead of PDF
    const content = generateTextSummary();
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `VA-Analysis-${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    
    setTimeout(() => {
      setIsExporting(false);
      toast({
        title: "Export complete",
        description: "Your analysis has been downloaded as a text file",
      });
    }, 500);
  };

  const handleEmailSummary = () => {
    const subject = encodeURIComponent("Virtual Assistant Role Analysis Summary");
    const body = encodeURIComponent(generateTextSummary());
    window.location.href = `mailto:?subject=${subject}&body=${body}`;
  };

  const handlePrint = () => {
    window.print();
  };

  const handleComplete = () => {
    onDataChange({ reviewed: true, reviewedAt: new Date() });
    onComplete();
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="text-center space-y-2">
        <div className="flex justify-center mb-4">
          <div className="w-16 h-16 bg-gradient-to-br from-green-100 to-green-200 rounded-full flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8 text-green-600" />
          </div>
        </div>
        <h2 className="text-3xl font-bold text-gray-900">Analysis Complete!</h2>
        <p className="text-gray-600 max-w-2xl mx-auto">
          Great job! Here's a comprehensive summary of your virtual assistant role analysis. 
          Review the details and export them for your records.
        </p>
      </div>

      {/* Statistics Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <Card className="border-0 shadow-sm bg-gradient-to-br from-blue-50 to-blue-100">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-blue-600">Objectives</p>
                <p className="text-2xl font-bold text-gray-900">{stats.totalObjectives}</p>
              </div>
              <Target className="w-6 h-6 text-blue-500" />
            </div>
            <Progress value={stats.completionRate} className="h-1 mt-2" />
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm bg-gradient-to-br from-green-50 to-green-100">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-green-600">Tasks</p>
                <p className="text-2xl font-bold text-gray-900">{stats.totalTasks}</p>
              </div>
              <ClipboardList className="w-6 h-6 text-green-500" />
            </div>
            <p className="text-xs text-gray-600 mt-1">{stats.delegateTasks} to delegate</p>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm bg-gradient-to-br from-purple-50 to-purple-100">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-purple-600">Weekly Hours</p>
                <p className="text-2xl font-bold text-gray-900">{stats.totalHours}</p>
              </div>
              <Clock className="w-6 h-6 text-purple-500" />
            </div>
            <p className="text-xs text-gray-600 mt-1">Estimated workload</p>
          </CardContent>
        </Card>

        <Card className="border-0 shadow-sm bg-gradient-to-br from-orange-50 to-orange-100">
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-orange-600">Delegation</p>
                <p className="text-2xl font-bold text-gray-900">{stats.delegationRate.toFixed(0)}%</p>
              </div>
              <TrendingUp className="w-6 h-6 text-orange-500" />
            </div>
            <Progress value={stats.delegationRate} className="h-1 mt-2" />
          </CardContent>
        </Card>
      </div>

      {/* Main Content Tabs */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Analysis Summary</CardTitle>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyToClipboard}
              >
                {isCopied ? (
                  <Check className="w-4 h-4 mr-1" />
                ) : (
                  <Copy className="w-4 h-4 mr-1" />
                )}
                {isCopied ? 'Copied!' : 'Copy'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleEmailSummary}
              >
                <Mail className="w-4 h-4 mr-1" />
                Email
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handlePrint}
              >
                <Printer className="w-4 h-4 mr-1" />
                Print
              </Button>
              <Button
                size="sm"
                onClick={handleExportPDF}
                disabled={isExporting}
              >
                {isExporting ? (
                  <Loader2 className="w-4 h-4 mr-1 animate-spin" />
                ) : (
                  <Download className="w-4 h-4 mr-1" />
                )}
                Export PDF
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="summary">Summary</TabsTrigger>
              <TabsTrigger value="objectives">Objectives</TabsTrigger>
              <TabsTrigger value="tasks">Tasks</TabsTrigger>
              <TabsTrigger value="schedule">Schedule</TabsTrigger>
            </TabsList>

            <TabsContent value="summary" className="space-y-4 mt-4">
              {summaryData && summaryData.map((section, idx) => (
                <div key={idx} className="space-y-3">
                  <div className="flex items-center gap-2 text-gray-700">
                    {section.icon}
                    <h3 className="font-semibold">{section.title}</h3>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pl-7">
                    {section.items.map((item, itemIdx) => (
                      <div key={itemIdx} className="flex items-start gap-2">
                        <span className="text-sm text-gray-500 min-w-[80px]">{item.label}:</span>
                        <div className="text-sm text-gray-900 font-medium flex-1">
                          {item.value}
                        </div>
                      </div>
                    ))}
                  </div>
                  {idx < summaryData.length - 1 && <Separator className="my-4" />}
                </div>
              ))}
            </TabsContent>

            <TabsContent value="objectives" className="space-y-4 mt-4">
              {objectivesData.length === 0 ? (
                <p className="text-center text-gray-500 py-8">No objectives defined</p>
              ) : (
                objectivesData.map((obj: any, idx: number) => (
                  <Card key={idx} className="border-l-4 border-l-blue-500">
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <CardTitle className="text-lg">{obj.priority}</CardTitle>
                        {obj.isApproved && (
                          <Badge className="bg-green-100 text-green-700">Approved</Badge>
                        )}
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {obj.responsibilities.length > 0 && (
                        <div>
                          <p className="text-sm font-medium text-gray-700 mb-1">Responsibilities:</p>
                          <ul className="space-y-1">
                            {obj.responsibilities.map((resp: string, respIdx: number) => (
                              <li key={respIdx} className="text-sm text-gray-600 flex items-start gap-2">
                                <CheckCircle2 className="w-3 h-3 text-green-600 mt-0.5 flex-shrink-0" />
                                <span>{resp}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {obj.metrics.length > 0 && (
                        <div>
                          <p className="text-sm font-medium text-gray-700 mb-1">Success Metrics:</p>
                          <ul className="space-y-1">
                            {obj.metrics.map((metric: string, metricIdx: number) => (
                              <li key={metricIdx} className="text-sm text-gray-600 flex items-start gap-2">
                                <Target className="w-3 h-3 text-blue-600 mt-0.5 flex-shrink-0" />
                                <span>{metric}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))
              )}
            </TabsContent>

            <TabsContent value="tasks" className="space-y-4 mt-4">
              {tasksData.length === 0 ? (
                <p className="text-center text-gray-500 py-8">No tasks defined</p>
              ) : (
                <div className="space-y-3">
                  {tasksData.map((task: any, idx: number) => (
                    <Card key={idx} className={cn(
                      "border-l-4",
                      task.delegationScore >= 4 ? "border-l-emerald-500" :
                      task.delegationScore >= 1 ? "border-l-green-500" :
                      task.delegationScore === 0 ? "border-l-yellow-500" :
                      "border-l-gray-400"
                    )}>
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between">
                          <div className="flex-1">
                            <h4 className="font-semibold text-gray-900">{task.title}</h4>
                            <p className="text-sm text-gray-600 mt-1">{task.description}</p>
                            <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                              <span>Impact: {task.impactRating}/10</span>
                              <span>Effort: {task.effortRating}/10</span>
                              {task.estimatedHours && (
                                <span>{task.estimatedHours} hrs/week</span>
                              )}
                            </div>
                          </div>
                          <Badge variant="outline" className={cn(
                            "ml-4",
                            task.delegationScore >= 4 ? "border-emerald-500 text-emerald-700" :
                            task.delegationScore >= 1 ? "border-green-500 text-green-700" :
                            task.delegationScore === 0 ? "border-yellow-500 text-yellow-700" :
                            "border-gray-500 text-gray-700"
                          )}>
                            {task.delegationScore >= 1 ? 'Delegate' : 'Keep'}
                          </Badge>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="schedule" className="space-y-4 mt-4">
              <div className="text-center py-8">
                <Calendar className="w-12 h-12 text-gray-400 mx-auto mb-4" />
                <h3 className="font-semibold text-gray-900 mb-2">Work Schedule</h3>
                {workflowData?.step5?.talentWorkHours && (
                  <p className="text-gray-600">
                    <Clock className="w-4 h-4 inline mr-1" />
                    {workflowData.step5.talentWorkHours}
                  </p>
                )}
                {workflowData?.step5?.talentWorkTimezone && (
                  <p className="text-gray-600 mt-1">
                    <Globe className="w-4 h-4 inline mr-1" />
                    {workflowData.step5.talentWorkTimezone}
                  </p>
                )}
                {!workflowData?.step5?.talentWorkHours && !workflowData?.step5?.talentWorkTimezone && (
                  <p className="text-gray-500">No schedule information provided</p>
                )}
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Thank You Message */}
      <Card className="border-0 shadow-lg bg-gradient-to-br from-green-50 to-blue-50">
        <CardContent className="p-8 text-center">
          <Heart className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h3 className="text-2xl font-bold text-gray-900 mb-2">Thank You!</h3>
          <p className="text-gray-600 max-w-md mx-auto">
            We appreciate you taking the time to complete this comprehensive analysis. 
            Your detailed responses will help us match you with the perfect virtual assistant for your needs.
          </p>
        </CardContent>
      </Card>

      {/* Navigation */}
      <div className="flex justify-between pt-4">
        <Button variant="outline" onClick={onBack}>
          Back to Review
        </Button>
        
        <Button 
          onClick={handleComplete}
          disabled={isCompleting}
          size="lg"
          className="bg-green-600 hover:bg-green-700"
        >
          {isCompleting ? (
            <Loader2 className="w-5 h-5 animate-spin mr-2" />
          ) : (
            <CheckCircle2 className="w-5 h-5 mr-2" />
          )}
          Complete Analysis
        </Button>
      </div>
    </div>
  );
}