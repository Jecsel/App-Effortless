import { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { CheckCircle2, Loader2, ArrowRight, Sparkles, ChevronRight, AlertCircle } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';

interface ProgressiveAnalysisModalProps {
  isOpen: boolean;
  meetingTitle: string;
  meetingId: number;
  onClose: () => void;
  onComplete?: () => void;
}

type AnalysisPhase = 'idle' | 'phase1' | 'review1' | 'phase2' | 'review2' | 'phase3' | 'complete';

interface Phase1Data {
  personalProfile: any;
  businessIntelligence: any;
  goalsAndChallenges: any;
  overallConfidence: number;
}

interface Phase2Data {
  coreRoleObjectives: any;
}

interface Phase3Data {
  keyTasks: any;
}

export function ProgressiveAnalysisModal({ 
  isOpen, 
  meetingTitle, 
  meetingId, 
  onClose,
  onComplete 
}: ProgressiveAnalysisModalProps) {
  const [currentPhase, setCurrentPhase] = useState<AnalysisPhase>('idle');
  const [phase1Data, setPhase1Data] = useState<Phase1Data | null>(null);
  const [phase2Data, setPhase2Data] = useState<Phase2Data | null>(null);
  const [phase3Data, setPhase3Data] = useState<Phase3Data | null>(null);
  const [activeTab, setActiveTab] = useState('personal');
  
  const { toast } = useToast();
  const queryClient = useQueryClient();

  // Phase 1: Analyze foundation (personal, business, challenges)
  const phase1Mutation = useMutation({
    mutationFn: () => {
      return apiRequest(`/api/sales-analysis/meetings/${meetingId}/analyze-phase1`, {
        method: 'POST',
        data: {}
      });
    },
    onSuccess: (data) => {
      setPhase1Data(data.analysis);
      setCurrentPhase('review1');
      toast({
        title: "Foundation Analysis Complete",
        description: "Personal profile, business intelligence, and challenges have been analyzed."
      });
    },
    onError: (error) => {
      console.error('Phase 1 failed:', error);
      setCurrentPhase('idle');
      toast({
        title: "Analysis Failed",
        description: error instanceof Error ? error.message : "Failed to complete foundation analysis",
        variant: "destructive"
      });
    }
  });

  // Phase 2: Generate objectives based on confirmed Phase 1 data
  const phase2Mutation = useMutation({
    mutationFn: () => {
      return apiRequest(`/api/sales-analysis/meetings/${meetingId}/analyze-phase2`, {
        method: 'POST',
        data: { phase1Data }
      });
    },
    onSuccess: (data) => {
      setPhase2Data(data.analysis);
      setCurrentPhase('review2');
      toast({
        title: "Objectives Generated",
        description: "Core role objectives have been created based on your business needs."
      });
    },
    onError: (error) => {
      console.error('Phase 2 failed:', error);
      setCurrentPhase('review1');
      toast({
        title: "Failed to Generate Objectives",
        description: error instanceof Error ? error.message : "Failed to generate objectives",
        variant: "destructive"
      });
    }
  });

  // Phase 3: Generate tasks based on confirmed objectives
  const phase3Mutation = useMutation({
    mutationFn: () => {
      return apiRequest(`/api/sales-analysis/meetings/${meetingId}/analyze-phase3`, {
        method: 'POST',
        data: { phase1Data, phase2Data }
      });
    },
    onSuccess: (data) => {
      setPhase3Data(data.analysis);
      setCurrentPhase('complete');
      
      // Invalidate relevant queries
      queryClient.invalidateQueries({
        queryKey: ['/api/sales-analysis/meetings', meetingId]
      });
      
      toast({
        title: "Analysis Complete!",
        description: "All phases completed successfully. Key tasks have been generated."
      });
      
      if (onComplete) {
        setTimeout(onComplete, 2000);
      }
    },
    onError: (error) => {
      console.error('Phase 3 failed:', error);
      setCurrentPhase('review2');
      toast({
        title: "Failed to Generate Tasks",
        description: error instanceof Error ? error.message : "Failed to generate tasks",
        variant: "destructive"
      });
    }
  });

  const startAnalysis = () => {
    setCurrentPhase('phase1');
    phase1Mutation.mutate();
  };

  const proceedToPhase2 = () => {
    setCurrentPhase('phase2');
    phase2Mutation.mutate();
  };

  const proceedToPhase3 = () => {
    setCurrentPhase('phase3');
    phase3Mutation.mutate();
  };

  const getProgressValue = () => {
    switch (currentPhase) {
      case 'idle': return 0;
      case 'phase1': return 15;
      case 'review1': return 33;
      case 'phase2': return 50;
      case 'review2': return 66;
      case 'phase3': return 85;
      case 'complete': return 100;
      default: return 0;
    }
  };

  const getPhaseDescription = () => {
    switch (currentPhase) {
      case 'idle':
        return "Ready to start progressive analysis";
      case 'phase1':
        return "Analyzing personal profile, business intelligence, and challenges...";
      case 'review1':
        return "Review foundation data before generating objectives";
      case 'phase2':
        return "Generating core role objectives based on your data...";
      case 'review2':
        return "Review objectives before generating tasks";
      case 'phase3':
        return "Creating actionable tasks based on objectives...";
      case 'complete':
        return "Analysis complete! All data has been generated.";
      default:
        return "";
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-purple-500" />
            Progressive AI Analysis
          </DialogTitle>
          <DialogDescription>
            {meetingTitle}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 flex-1 overflow-hidden">
          {/* Progress Bar */}
          <div className="space-y-2">
            <div className="flex justify-between text-sm text-gray-600">
              <span>{getPhaseDescription()}</span>
              <span>{getProgressValue()}%</span>
            </div>
            <Progress value={getProgressValue()} className="h-2" />
          </div>

          {/* Phase Status Indicators */}
          <div className="flex items-center justify-between px-2">
            <div className="flex items-center gap-2">
              <div className={`flex items-center gap-1 ${getProgressValue() >= 33 ? 'text-green-600' : 'text-gray-400'}`}>
                {getProgressValue() >= 33 ? <CheckCircle2 className="w-4 h-4" /> : <div className="w-4 h-4 rounded-full border-2" />}
                <span className="text-xs font-medium">Foundation</span>
              </div>
              <ChevronRight className="w-4 h-4 text-gray-400" />
            </div>
            
            <div className="flex items-center gap-2">
              <div className={`flex items-center gap-1 ${getProgressValue() >= 66 ? 'text-green-600' : 'text-gray-400'}`}>
                {getProgressValue() >= 66 ? <CheckCircle2 className="w-4 h-4" /> : <div className="w-4 h-4 rounded-full border-2" />}
                <span className="text-xs font-medium">Objectives</span>
              </div>
              <ChevronRight className="w-4 h-4 text-gray-400" />
            </div>
            
            <div className="flex items-center gap-2">
              <div className={`flex items-center gap-1 ${getProgressValue() >= 100 ? 'text-green-600' : 'text-gray-400'}`}>
                {getProgressValue() >= 100 ? <CheckCircle2 className="w-4 h-4" /> : <div className="w-4 h-4 rounded-full border-2" />}
                <span className="text-xs font-medium">Tasks</span>
              </div>
            </div>
          </div>

          {/* Content Area */}
          <ScrollArea className="flex-1 pr-4">
            {/* Idle State */}
            {currentPhase === 'idle' && (
              <Card>
                <CardHeader>
                  <CardTitle>Start Progressive Analysis</CardTitle>
                  <CardDescription>
                    This intelligent analysis happens in 3 phases to ensure accuracy
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <Badge className="mt-0.5">1</Badge>
                      <div>
                        <p className="font-medium">Foundation Analysis</p>
                        <p className="text-sm text-gray-600">Extract personal profile, business intelligence, and challenges</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <Badge className="mt-0.5">2</Badge>
                      <div>
                        <p className="font-medium">Generate Objectives</p>
                        <p className="text-sm text-gray-600">Create SMART objectives based on confirmed data</p>
                      </div>
                    </div>
                    <div className="flex items-start gap-3">
                      <Badge className="mt-0.5">3</Badge>
                      <div>
                        <p className="font-medium">Create Tasks</p>
                        <p className="text-sm text-gray-600">Generate actionable tasks aligned with objectives</p>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Phase 1: Analyzing */}
            {currentPhase === 'phase1' && (
              <Card>
                <CardContent className="pt-6">
                  <div className="flex flex-col items-center justify-center space-y-4 py-8">
                    <Loader2 className="w-8 h-8 animate-spin text-purple-500" />
                    <p className="text-lg font-medium">Analyzing Foundation Data</p>
                    <p className="text-sm text-gray-600 text-center max-w-md">
                      Extracting personal profile, business intelligence, and identifying key challenges from the transcript...
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Review Phase 1 Data */}
            {currentPhase === 'review1' && phase1Data && (
              <div className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      Foundation Analysis Complete
                      <Badge variant="secondary">
                        {phase1Data.overallConfidence}% Confidence
                      </Badge>
                    </CardTitle>
                    <CardDescription>
                      Review the extracted information before proceeding to generate objectives
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Tabs value={activeTab} onValueChange={setActiveTab}>
                      <TabsList className="grid w-full grid-cols-3">
                        <TabsTrigger value="personal">Personal Profile</TabsTrigger>
                        <TabsTrigger value="business">Business Intelligence</TabsTrigger>
                        <TabsTrigger value="challenges">Goals & Challenges</TabsTrigger>
                      </TabsList>
                      
                      <TabsContent value="personal" className="space-y-3 mt-4">
                        {phase1Data.personalProfile.fullName && (
                          <div>
                            <p className="text-sm font-medium text-gray-600">Name</p>
                            <p>{phase1Data.personalProfile.fullName}</p>
                          </div>
                        )}
                        {phase1Data.personalProfile.techComfortLevel && (
                          <div>
                            <p className="text-sm font-medium text-gray-600">Tech Comfort</p>
                            <Badge variant="outline">{phase1Data.personalProfile.techComfortLevel}</Badge>
                          </div>
                        )}
                        {phase1Data.personalProfile.passions?.length > 0 && (
                          <div>
                            <p className="text-sm font-medium text-gray-600">Interests</p>
                            <div className="flex flex-wrap gap-2 mt-1">
                              {phase1Data.personalProfile.passions.map((passion: string, i: number) => (
                                <Badge key={i} variant="secondary">{passion}</Badge>
                              ))}
                            </div>
                          </div>
                        )}
                      </TabsContent>
                      
                      <TabsContent value="business" className="space-y-3 mt-4">
                        {phase1Data.businessIntelligence.industryType?.length > 0 && (
                          <div>
                            <p className="text-sm font-medium text-gray-600">Industry</p>
                            <div className="flex flex-wrap gap-2 mt-1">
                              {phase1Data.businessIntelligence.industryType.map((type: string, i: number) => (
                                <Badge key={i} variant="secondary">{type}</Badge>
                              ))}
                            </div>
                          </div>
                        )}
                        {phase1Data.businessIntelligence.businessDescription && (
                          <div>
                            <p className="text-sm font-medium text-gray-600">Description</p>
                            <p className="text-sm">{phase1Data.businessIntelligence.businessDescription}</p>
                          </div>
                        )}
                        {phase1Data.businessIntelligence.coreCompanyValues?.length > 0 && (
                          <div>
                            <p className="text-sm font-medium text-gray-600">Values</p>
                            <div className="flex flex-wrap gap-2 mt-1">
                              {phase1Data.businessIntelligence.coreCompanyValues.map((value: string, i: number) => (
                                <Badge key={i} variant="outline">{value}</Badge>
                              ))}
                            </div>
                          </div>
                        )}
                      </TabsContent>
                      
                      <TabsContent value="challenges" className="space-y-3 mt-4">
                        {phase1Data.goalsAndChallenges.currentChallenges?.length > 0 && (
                          <div className="space-y-2">
                            <p className="text-sm font-medium text-gray-600">Top Challenges</p>
                            {phase1Data.goalsAndChallenges.currentChallenges.slice(0, 3).map((challenge: any, i: number) => (
                              <Card key={i} className="p-3">
                                <div className="flex items-start gap-2">
                                  <AlertCircle className={`w-4 h-4 mt-0.5 ${
                                    challenge.impact === 'high' ? 'text-red-500' :
                                    challenge.impact === 'medium' ? 'text-yellow-500' :
                                    'text-blue-500'
                                  }`} />
                                  <div className="flex-1">
                                    <p className="font-medium text-sm">{challenge.challenge}</p>
                                    {challenge.businessImpact && (
                                      <p className="text-xs text-gray-600 mt-1">{challenge.businessImpact}</p>
                                    )}
                                  </div>
                                </div>
                              </Card>
                            ))}
                          </div>
                        )}
                      </TabsContent>
                    </Tabs>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Phase 2: Generating Objectives */}
            {currentPhase === 'phase2' && (
              <Card>
                <CardContent className="pt-6">
                  <div className="flex flex-col items-center justify-center space-y-4 py-8">
                    <Loader2 className="w-8 h-8 animate-spin text-purple-500" />
                    <p className="text-lg font-medium">Generating Core Objectives</p>
                    <p className="text-sm text-gray-600 text-center max-w-md">
                      Creating SMART objectives based on your confirmed business data and challenges...
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Review Phase 2 Data */}
            {currentPhase === 'review2' && phase2Data && (
              <div className="space-y-4">
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center justify-between">
                      Core Role Objectives Generated
                      <Badge variant="secondary">
                        {phase2Data.coreRoleObjectives.objectives.length} Objectives
                      </Badge>
                    </CardTitle>
                    <CardDescription>
                      Review the objectives before generating specific tasks
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {phase2Data.coreRoleObjectives.objectives.map((objective: any, i: number) => (
                        <Card key={i} className="p-4">
                          <div className="space-y-2">
                            <div className="flex items-start justify-between">
                              <p className="font-medium">{objective.objective}</p>
                              <Badge variant={objective.priority === 'high' ? 'destructive' : 'secondary'}>
                                {objective.priority}
                              </Badge>
                            </div>
                            <p className="text-sm text-gray-600">{objective.measurableMetric}</p>
                            <div className="flex items-center gap-4 text-xs text-gray-500">
                              <span>📅 {objective.timeline}</span>
                              {objective.dependencies?.length > 0 && (
                                <span>🔗 {objective.dependencies.length} dependencies</span>
                              )}
                            </div>
                          </div>
                        </Card>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            )}

            {/* Phase 3: Generating Tasks */}
            {currentPhase === 'phase3' && (
              <Card>
                <CardContent className="pt-6">
                  <div className="flex flex-col items-center justify-center space-y-4 py-8">
                    <Loader2 className="w-8 h-8 animate-spin text-purple-500" />
                    <p className="text-lg font-medium">Creating Key Tasks</p>
                    <p className="text-sm text-gray-600 text-center max-w-md">
                      Generating actionable tasks with delegation scores based on your objectives...
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Complete */}
            {currentPhase === 'complete' && phase3Data && (
              <Card className="border-green-200 bg-green-50/50">
                <CardContent className="pt-6">
                  <div className="flex flex-col items-center justify-center space-y-4 py-8">
                    <CheckCircle2 className="w-12 h-12 text-green-600" />
                    <p className="text-lg font-medium">Analysis Complete!</p>
                    <div className="text-center space-y-2">
                      <p className="text-sm text-gray-600">Successfully generated:</p>
                      <div className="flex items-center justify-center gap-4">
                        <Badge variant="secondary">3 Foundation Steps</Badge>
                        <Badge variant="secondary">{phase2Data?.coreRoleObjectives.objectives.length} Objectives</Badge>
                        <Badge variant="secondary">{phase3Data.keyTasks.tasks.length} Tasks</Badge>
                      </div>
                      <p className="text-sm text-gray-600 mt-3">
                        Total weekly hours: {phase3Data.keyTasks.totalWeeklyHours} hrs/week
                      </p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            )}
          </ScrollArea>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
          
          {currentPhase === 'idle' && (
            <Button onClick={startAnalysis} className="gap-2">
              <Sparkles className="w-4 h-4" />
              Start Analysis
            </Button>
          )}
          
          {currentPhase === 'review1' && (
            <Button onClick={proceedToPhase2} className="gap-2">
              Generate Objectives
              <ArrowRight className="w-4 h-4" />
            </Button>
          )}
          
          {currentPhase === 'review2' && (
            <Button onClick={proceedToPhase3} className="gap-2">
              Generate Tasks
              <ArrowRight className="w-4 h-4" />
            </Button>
          )}
          
          {currentPhase === 'complete' && (
            <Button onClick={onClose} variant="default">
              Done
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}