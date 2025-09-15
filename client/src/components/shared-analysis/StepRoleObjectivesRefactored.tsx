// Step 4: Refactored Role Objectives Component
import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  Target, 
  Sparkles, 
  RefreshCw, 
  Check, 
  ChevronRight,
  AlertCircle,
  Loader2,
  Edit,
  CheckCircle2,
  X
} from 'lucide-react';
import { RoleObjectives, ROLE_OBJECTIVE_CATEGORIES, RoleObjectiveCategory } from '../../../../shared/types/sharedAnalysisWorkflow';
import { AIAnalysisProgressModal } from './AIAnalysisProgressModal';
import RefinementDialog from './RefinementDialog';
import { cn } from '@/lib/utils';
import * as Sentry from '@sentry/react';
import { queryClient } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';

interface ObjectivePriority {
  id: number;
  keyPriority: RoleObjectiveCategory;
  coreResponsibilities: string[];
  successMetrics: string[];
  isApproved: boolean;
  isExpanded: boolean;
  confidence?: number;
  source?: string;
}

interface StepRoleObjectivesRefactoredProps {
  shareToken: string;
  meetingId?: number;
  initialData?: Partial<RoleObjectives>;
  onDataChange: (data: Partial<RoleObjectives>) => void;
  onNext: () => void;
  onBack: () => void;
  onAiAnalyze?: () => void;
  isLoading?: boolean;
  aiSuggestions?: Partial<RoleObjectives>;
  analysisStatus?: 'idle' | 'triggered' | 'analyzing' | 'complete' | 'pre-fetching' | 'ready';
}

const PRIORITY_CATEGORY_STYLES = [
  { key: ROLE_OBJECTIVE_CATEGORIES[0], icon: '🎯', color: 'bg-red-50 border-red-200' }, // Current business challenges
  { key: ROLE_OBJECTIVE_CATEGORIES[1], icon: '⚡', color: 'bg-blue-50 border-blue-200' }, // Operational efficiency
  { key: ROLE_OBJECTIVE_CATEGORIES[2], icon: '📈', color: 'bg-green-50 border-green-200' }, // Growth and scaling
  { key: ROLE_OBJECTIVE_CATEGORIES[3], icon: '⏰', color: 'bg-purple-50 border-purple-200' }, // Time management
  { key: ROLE_OBJECTIVE_CATEGORIES[4], icon: '🔧', color: 'bg-yellow-50 border-yellow-200' }, // Technology optimization
];

export function StepRoleObjectivesRefactored({
  shareToken,
  meetingId,
  initialData,
  onDataChange,
  onNext,
  onBack,
  onAiAnalyze,
  isLoading = false,
  aiSuggestions,
  analysisStatus = 'idle',
}: StepRoleObjectivesRefactoredProps) {
  const { toast } = useToast();
  const [objectives, setObjectives] = useState<ObjectivePriority[]>([]);
  const [isAnalysisModalOpen, setIsAnalysisModalOpen] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [analysisStage, setAnalysisStage] = useState<'initializing' | 'analyzing' | 'extracting' | 'finalizing' | 'complete'>('initializing');
  const [selectedObjective, setSelectedObjective] = useState<ObjectivePriority | null>(null);
  const [isRefinementOpen, setIsRefinementOpen] = useState(false);
  const [expandedObjectives, setExpandedObjectives] = useState<Set<number>>(new Set());

  // Initialize objectives from initial data
  useEffect(() => {
    if (initialData?.coreObjectives && Array.isArray(initialData.coreObjectives)) {
      const parsedObjectives: ObjectivePriority[] = [];
      
      initialData.coreObjectives.forEach((obj, index) => {
        // Handle string format
        if (typeof obj === 'string') {
          // Skip string-only objectives as they don't have structure
          return;
        }
        
        // Handle object with text and priorityStructure
        if (typeof obj === 'object' && 'text' in obj) {
          const textObj = obj as any;
          if (textObj.priorityStructure) {
            parsedObjectives.push({
              id: index,
              keyPriority: textObj.priorityStructure.keyPriority || '',
              coreResponsibilities: textObj.priorityStructure.coreResponsibilities || [],
              successMetrics: textObj.priorityStructure.successMetrics || [],
              isApproved: textObj.isApproved || false,
              isExpanded: false,
              confidence: textObj.confidence,
              source: textObj.source
            });
          }
        }
        // Handle legacy object format with objective, metric, timebound
        else if (typeof obj === 'object' && 'objective' in obj) {
          const legacyObj = obj as any;
          if (legacyObj.priorityStructure) {
            parsedObjectives.push({
              id: index,
              keyPriority: legacyObj.priorityStructure.keyPriority || legacyObj.objective || '',
              coreResponsibilities: legacyObj.priorityStructure.coreResponsibilities || [],
              successMetrics: legacyObj.priorityStructure.successMetrics || [],
              isApproved: false,
              isExpanded: false,
              confidence: legacyObj.confidence,
              source: legacyObj.source
            });
          }
        }
        // Handle direct structure format
        else if (typeof obj === 'object' && 'keyPriority' in obj) {
          const directObj = obj as any;
          parsedObjectives.push({
            id: index,
            keyPriority: directObj.keyPriority || '',
            coreResponsibilities: directObj.coreResponsibilities || [],
            successMetrics: directObj.successMetrics || [],
            isApproved: false,
            isExpanded: false,
            confidence: directObj.confidence,
            source: directObj.source
          });
        }
      });
      
      setObjectives(parsedObjectives);
    }
  }, [initialData]);

  // Auto-trigger analysis if no objectives exist
  useEffect(() => {
    if (objectives.length === 0 && !isLoading && onAiAnalyze) {
      const timer = setTimeout(() => {
        handleRegenerate();
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [objectives.length, isLoading, onAiAnalyze]);

  // Handle analysis progress
  useEffect(() => {
    if (isLoading && isAnalysisModalOpen) {
      const interval = setInterval(() => {
        setAnalysisProgress(prev => {
          if (prev >= 90) return 90;
          return prev + Math.random() * 15;
        });
        
        setAnalysisStage(prev => {
          if (analysisProgress > 60) return 'finalizing';
          if (analysisProgress > 30) return 'extracting';
          if (analysisProgress > 10) return 'analyzing';
          return prev;
        });
      }, 1000);
      
      return () => clearInterval(interval);
    } else if (!isLoading && isAnalysisModalOpen) {
      setAnalysisStage('complete');
      setAnalysisProgress(100);
      setTimeout(() => {
        setIsAnalysisModalOpen(false);
        setAnalysisProgress(0);
        setAnalysisStage('initializing');
      }, 1500);
    }
  }, [isLoading, isAnalysisModalOpen, analysisProgress]);

  // Apply AI suggestions when they arrive
  useEffect(() => {
    if (aiSuggestions?.coreObjectives && Array.isArray(aiSuggestions.coreObjectives)) {
      const newObjectives: ObjectivePriority[] = [];
      
      aiSuggestions.coreObjectives.forEach((obj, index) => {
        const aiObj = obj as any;
        if (typeof aiObj === 'object' && aiObj.keyPriority) {
          newObjectives.push({
            id: index,
            keyPriority: aiObj.keyPriority || '',
            coreResponsibilities: aiObj.coreResponsibilities || [],
            successMetrics: aiObj.successMetrics || [],
            isApproved: false,
            isExpanded: false,
            confidence: aiObj.confidence,
            source: 'ai-generated'
          });
        }
      });
      
      if (newObjectives.length > 0) {
        setObjectives(newObjectives);
        saveObjectives(newObjectives);
      }
    }
  }, [aiSuggestions]);

  const saveObjectives = useCallback((objectivesToSave: ObjectivePriority[]) => {
    const formattedObjectives = objectivesToSave.map(obj => ({
      text: `${obj.keyPriority} - Focus on key responsibilities and success metrics`,
      isApproved: obj.isApproved,
      priorityStructure: {
        keyPriority: obj.keyPriority,
        coreResponsibilities: obj.coreResponsibilities,
        successMetrics: obj.successMetrics
      },
      confidence: obj.confidence,
      source: obj.source
    }));
    
    onDataChange({ coreObjectives: formattedObjectives });
  }, [onDataChange]);

  const handleRegenerate = useCallback(() => {
    setIsAnalysisModalOpen(true);
    setAnalysisStage('initializing');
    setAnalysisProgress(0);
    
    Sentry.captureMessage('[REFACTORED] Role Objectives - Regenerate triggered', {
      level: 'info',
      tags: {
        component: 'StepRoleObjectivesRefactored',
        action: 'regenerate_analysis'
      }
    });
    
    if (onAiAnalyze) {
      onAiAnalyze();
    }
  }, [onAiAnalyze]);

  const toggleObjectiveExpansion = useCallback((id: number) => {
    setExpandedObjectives(prev => {
      const newSet = new Set(prev);
      if (newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      return newSet;
    });
  }, []);

  const toggleApproval = useCallback((id: number) => {
    const updatedObjectives = objectives.map(obj => 
      obj.id === id ? { ...obj, isApproved: !obj.isApproved } : obj
    );
    setObjectives(updatedObjectives);
    saveObjectives(updatedObjectives);
  }, [objectives, saveObjectives]);

  const handleRefine = useCallback((objective: ObjectivePriority) => {
    setSelectedObjective(objective);
    setIsRefinementOpen(true);
  }, []);

  const handleAcceptRefinement = useCallback((refinedObjective: any) => {
    if (selectedObjective) {
      const updatedObjectives = objectives.map(obj => {
        if (obj.id === selectedObjective.id) {
          return {
            ...obj,
            keyPriority: refinedObjective.priorityStructure?.keyPriority || obj.keyPriority,
            coreResponsibilities: refinedObjective.priorityStructure?.coreResponsibilities || obj.coreResponsibilities,
            successMetrics: refinedObjective.priorityStructure?.successMetrics || obj.successMetrics,
            confidence: refinedObjective.confidence,
            source: 'refined'
          };
        }
        return obj;
      });
      
      setObjectives(updatedObjectives);
      saveObjectives(updatedObjectives);
    }
    
    setIsRefinementOpen(false);
    setSelectedObjective(null);
  }, [selectedObjective, objectives, saveObjectives]);

  const approvedCount = objectives.filter(obj => obj.isApproved).length;
  
  // Check if all 5 categories are present
  const presentCategories = new Set(objectives.map(obj => obj.keyPriority));
  const hasAllCategories = ROLE_OBJECTIVE_CATEGORIES.every(cat => presentCategories.has(cat));
  
  const canProceed = hasAllCategories && approvedCount >= 3;

  const getPriorityStyle = (priority: string) => {
    const category = PRIORITY_CATEGORY_STYLES.find(cat => 
      cat.key === priority || priority.toLowerCase().includes(cat.key.toLowerCase())
    );
    return category || PRIORITY_CATEGORY_STYLES[0]; // Default to first category
  };

  return (
    <>
      <AIAnalysisProgressModal
        isOpen={isAnalysisModalOpen}
        onClose={() => setIsAnalysisModalOpen(false)}
        analysisProgress={analysisProgress}
        analysisStage={analysisStage}
      />

      {selectedObjective && (
        <RefinementDialog
          open={isRefinementOpen}
          onOpenChange={setIsRefinementOpen}
          objective={{
            id: selectedObjective.id,
            text: selectedObjective.keyPriority,
            priorityStructure: {
              keyPriority: selectedObjective.keyPriority,
              coreResponsibilities: selectedObjective.coreResponsibilities,
              successMetrics: selectedObjective.successMetrics
            }
          }}
          objectiveIndex={selectedObjective.id}
          shareToken={shareToken}
          meetingId={meetingId}
          onAcceptRefinement={handleAcceptRefinement}
        />
      )}

      <div className="max-w-5xl mx-auto space-y-6">
        {/* Header */}
        <div className="text-center space-y-2">
          <h2 className="text-3xl font-bold text-gray-900">Core Role Objectives</h2>
          <p className="text-gray-600 max-w-2xl mx-auto">
            Review and approve the key priority areas for your virtual assistant role. 
            Each objective includes specific responsibilities and measurable success metrics.
          </p>
        </div>

        {/* Progress Indicator */}
        <Card className="border-0 shadow-sm bg-gradient-to-r from-blue-50 to-purple-50">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-white rounded-lg shadow-sm">
                  <Target className="w-5 h-5 text-blue-600" />
                </div>
                <div>
                  <p className="font-semibold text-gray-900">Approval Progress</p>
                  <p className="text-sm text-gray-600">
                    {approvedCount} of {Math.max(objectives.length, 5)} objectives approved
                  </p>
                </div>
              </div>
              
              <div className="flex items-center gap-2">
                {/* Clear button - only show if there are objectives that don't match the 5 categories */}
                {objectives.length > 0 && !hasAllCategories && (
                  <Button
                    onClick={async () => {
                      try {
                        const response = await fetch(`/api/shared-workflow/${shareToken}/step/4/objectives`, {
                          method: 'DELETE'
                        });
                        
                        if (response.ok) {
                          // Clear local state
                          setObjectives([]);
                          // Force refresh of data
                          queryClient.invalidateQueries({ queryKey: [`/api/shared-workflow/${shareToken}/step/4`] });
                          toast({
                            title: "Objectives Cleared",
                            description: "Old objectives have been removed. Click 'Regenerate Analysis' to create new ones.",
                          });
                        } else {
                          throw new Error('Failed to clear objectives');
                        }
                      } catch (error) {
                        console.error('Error clearing objectives:', error);
                        toast({
                          title: "Error",
                          description: "Failed to clear objectives. Please try again.",
                          variant: "destructive"
                        });
                      }
                    }}
                    variant="destructive"
                    className="bg-red-500 hover:bg-red-600"
                    disabled={isLoading}
                  >
                    <X className="w-4 h-4 mr-2" />
                    Clear Old Objectives
                  </Button>
                )}
                <Button
                  variant="outline"
                  onClick={handleRegenerate}
                  disabled={isLoading}
                  className="bg-white"
                >
                  <RefreshCw className={cn("w-4 h-4 mr-2", isLoading && "animate-spin")} />
                  Regenerate Analysis
                </Button>
              </div>
            </div>

            {/* Progress Bar */}
            <div className="mt-4 w-full bg-white rounded-full h-2 shadow-inner">
              <div 
                className="bg-gradient-to-r from-blue-500 to-purple-500 h-2 rounded-full transition-all duration-500"
                style={{ width: `${(approvedCount / Math.max(objectives.length, 1)) * 100}%` }}
              />
            </div>
          </CardContent>
        </Card>

        {/* Objectives Grid */}
        <div className="grid gap-4">
          {objectives.length === 0 ? (
            <Card className="border-dashed">
              <CardContent className="p-12 text-center">
                <div className="flex flex-col items-center gap-4">
                  <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
                  <div>
                    <p className="text-lg font-medium text-gray-900">Analyzing your requirements...</p>
                    <p className="text-sm text-gray-600 mt-1">
                      AI is generating personalized objectives based on your business context
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : (
            objectives.map((objective) => {
              const style = getPriorityStyle(objective.keyPriority);
              const isExpanded = expandedObjectives.has(objective.id);
              
              return (
                <Card 
                  key={objective.id}
                  className={cn(
                    "transition-all duration-200 border-2",
                    style.color,
                    objective.isApproved && "ring-2 ring-green-500 ring-offset-2"
                  )}
                >
                  <CardHeader 
                    className="cursor-pointer"
                    onClick={() => toggleObjectiveExpansion(objective.id)}
                  >
                    <div className="flex items-start justify-between">
                      <div className="flex items-start gap-3 flex-1">
                        <span className="text-2xl mt-1">{style.icon}</span>
                        <div className="flex-1">
                          <CardTitle className="text-lg flex items-center gap-2">
                            {objective.keyPriority}
                            {objective.confidence && objective.confidence > 80 && (
                              <Badge variant="secondary" className="text-xs">
                                High Confidence
                              </Badge>
                            )}
                          </CardTitle>
                          <CardDescription className="mt-1">
                            {objective.coreResponsibilities.length} responsibilities • 
                            {objective.successMetrics.length} success metrics
                          </CardDescription>
                        </div>
                      </div>
                      
                      <div className="flex items-center gap-2">
                        {objective.isApproved && (
                          <CheckCircle2 className="w-5 h-5 text-green-600" />
                        )}
                        <ChevronRight className={cn(
                          "w-5 h-5 text-gray-400 transition-transform",
                          isExpanded && "rotate-90"
                        )} />
                      </div>
                    </div>
                  </CardHeader>
                  
                  {isExpanded && (
                    <CardContent className="space-y-4 pt-0">
                      {/* Core Responsibilities */}
                      <div>
                        <h4 className="font-medium text-sm text-gray-700 mb-2">
                          Core Responsibilities
                        </h4>
                        <ul className="space-y-1">
                          {objective.coreResponsibilities.map((resp, idx) => (
                            <li key={idx} className="flex items-start gap-2 text-sm">
                              <Check className="w-4 h-4 text-green-600 mt-0.5 flex-shrink-0" />
                              <span>{resp}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      
                      {/* Success Metrics */}
                      <div>
                        <h4 className="font-medium text-sm text-gray-700 mb-2">
                          Success Metrics
                        </h4>
                        <ul className="space-y-1">
                          {objective.successMetrics.map((metric, idx) => (
                            <li key={idx} className="flex items-start gap-2 text-sm">
                              <Target className="w-4 h-4 text-blue-600 mt-0.5 flex-shrink-0" />
                              <span>{metric}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                      
                      {/* Action Buttons */}
                      <div className="flex items-center gap-2 pt-2">
                        <Button
                          variant={objective.isApproved ? "secondary" : "default"}
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleApproval(objective.id);
                          }}
                        >
                          {objective.isApproved ? (
                            <>
                              <Check className="w-4 h-4 mr-1" />
                              Approved
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-4 h-4 mr-1" />
                              Approve
                            </>
                          )}
                        </Button>
                        
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRefine(objective);
                          }}
                        >
                          <Sparkles className="w-4 h-4 mr-1" />
                          Refine with AI
                        </Button>
                      </div>
                    </CardContent>
                  )}
                </Card>
              );
            })
          )}
        </div>

        {/* Guidance Alert */}
        {objectives.length > 0 && approvedCount < 3 && (
          <Alert className="border-yellow-200 bg-yellow-50">
            <AlertCircle className="w-4 h-4 text-yellow-600" />
            <AlertDescription className="text-gray-700">
              Please review and approve at least 3 objectives before proceeding. 
              Click on each card to expand details and use the refine button if you want to make improvements.
            </AlertDescription>
          </Alert>
        )}

        {/* Navigation */}
        <div className="flex justify-between pt-4">
          <Button 
            variant="outline" 
            onClick={onBack}
            disabled={isLoading}
          >
            Back
          </Button>
          
          <Button 
            onClick={onNext}
            disabled={!canProceed || isLoading}
            className="min-w-[120px]"
          >
            {isLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                Continue
                <ChevronRight className="w-4 h-4 ml-2" />
              </>
            )}
          </Button>
        </div>
      </div>
    </>
  );
}