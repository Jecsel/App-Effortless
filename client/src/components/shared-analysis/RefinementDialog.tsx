import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, Sparkles, Check, X } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
// Define the objective structure used in the UI
interface ObjectiveDisplay {
  id: number;
  text: string;
  isApproved?: boolean;
  isEditing?: boolean;
  hasChanges?: boolean;
  improvedVersion?: any;
  fullObjective?: {
    keyPriority: string;
    coreResponsibilities: string[];
    successMetrics: string[];
  };
  priorityStructure?: {
    keyPriority: string;
    coreResponsibilities: string[];
    successMetrics: string[];
  };
  confidence?: number;
  source?: string;
}

interface RefinementDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  objective: ObjectiveDisplay;
  objectiveIndex: number;
  shareToken: string;
  meetingId?: number;
  onAcceptRefinement: (refinedObjective: ObjectiveDisplay) => void;
}

const REFINEMENT_SUGGESTIONS = [
  'Make it more detailed and specific',
  'Focus more on team collaboration',
  'Add measurable timelines',
  'Emphasize automation and efficiency',
  'Include customer impact metrics',
  'Make it more strategic and high-level',
];

export default function RefinementDialog({
  open,
  onOpenChange,
  objective,
  objectiveIndex,
  shareToken,
  meetingId,
  onAcceptRefinement,
}: RefinementDialogProps) {
  const [prompt, setPrompt] = useState('');
  const [refinedObjective, setRefinedObjective] = useState<ObjectiveDisplay | null>(null);
  const { toast } = useToast();

  const refineMutation = useMutation({
    mutationFn: async () => {
      // Use objective.id if available, otherwise use objectiveIndex
      const objectiveId = objective.id || objectiveIndex;
      
      // Transform the objective structure to match backend expectations
      // Backend expects 'priorityStructure' but frontend uses 'fullObjective'
      const transformedObjective = {
        text: objective.text,
        priorityStructure: objective.fullObjective || objective.priorityStructure,
        isApproved: objective.isApproved,
        id: objective.id
      };
      
      const response = await apiRequest(
        `/api/share-analysis/shared-workflow/${shareToken}/step/4/objectives/${objectiveId}/refine`,
        {
          method: 'POST',
          data: {
            prompt,
            objective: transformedObjective,
            meetingId,
          },
        }
      );
      return response;
    },
    onSuccess: (data) => {
      if (data.success && data.refinedObjective) {
        setRefinedObjective(data.refinedObjective);
      } else {
        throw new Error(data.message || 'Failed to refine objective');
      }
    },
    onError: (error: Error) => {
      toast({
        title: 'Refinement Failed',
        description: error.message || 'Unable to refine the objective. Please try again.',
        variant: 'destructive',
      });
    },
  });

  const handleRefine = () => {
    if (!prompt.trim()) {
      toast({
        title: 'Prompt Required',
        description: 'Please enter instructions for how to refine this objective.',
        variant: 'destructive',
      });
      return;
    }
    refineMutation.mutate();
  };

  const handleAccept = () => {
    if (refinedObjective) {
      // Validate structure before accepting
      const hasValidStructure = 
        refinedObjective.priorityStructure?.coreResponsibilities?.length === 5 &&
        refinedObjective.priorityStructure?.successMetrics?.length === 5;
      
      if (!hasValidStructure) {
        toast({
          title: 'Invalid Structure',
          description: 'The refined objective must have exactly 5 responsibilities and 5 metrics.',
          variant: 'destructive',
        });
        return;
      }
      
      onAcceptRefinement(refinedObjective);
      onOpenChange(false);
      resetDialog();
    }
  };

  const handleCancel = () => {
    onOpenChange(false);
    resetDialog();
  };

  const resetDialog = () => {
    setPrompt('');
    setRefinedObjective(null);
    refineMutation.reset();
  };

  const renderObjectiveCard = (obj: ObjectiveDisplay, title: string, isRefined = false) => {
    // Get the priority structure from either fullObjective or priorityStructure
    const priorityStruct = obj.fullObjective || obj.priorityStructure;
    
    return (
      <Card className={isRefined ? 'border-green-500/50 bg-green-50/5' : ''}>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            {title}
            {isRefined && <Badge variant="secondary" className="text-xs">Refined</Badge>}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <p className="text-sm font-medium text-muted-foreground mb-1">Objective</p>
            <p className="text-sm">{obj.text}</p>
          </div>
          
          <div>
            <p className="text-sm font-medium text-muted-foreground mb-2">
              📋 Core Responsibilities ({priorityStruct?.coreResponsibilities?.length || 0})
            </p>
            <ol className="list-decimal list-inside space-y-1">
              {priorityStruct?.coreResponsibilities?.map((resp: string, idx: number) => (
                <li key={idx} className="text-xs text-muted-foreground">
                  {resp}
                </li>
              ))}
            </ol>
          </div>

          <div>
            <p className="text-sm font-medium text-muted-foreground mb-2">
              📊 Success Metrics ({priorityStruct?.successMetrics?.length || 0})
            </p>
            <ol className="list-decimal list-inside space-y-1">
              {priorityStruct?.successMetrics?.map((metric: string, idx: number) => (
                <li key={idx} className="text-xs text-muted-foreground">
                  {metric}
                </li>
              ))}
            </ol>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto" data-testid="dialog-refine-objective">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-yellow-500" />
            Refine Objective #{objectiveIndex + 1}
          </DialogTitle>
          <DialogDescription>
            Provide instructions to refine this objective. The AI will maintain the core intent while applying your refinements.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {!refinedObjective ? (
            <>
              {/* Current objective preview */}
              <div>
                <Label className="text-sm font-medium mb-2 block">Current Objective</Label>
                <Card>
                  <CardContent className="pt-4">
                    <p className="text-sm">{objective.text}</p>
                    <div className="mt-2 flex gap-4 text-xs text-muted-foreground">
                      <span>📋 {(objective.fullObjective || objective.priorityStructure)?.coreResponsibilities?.length || 0} Responsibilities</span>
                      <span>📊 {(objective.fullObjective || objective.priorityStructure)?.successMetrics?.length || 0} Metrics</span>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Refinement prompt */}
              <div>
                <Label htmlFor="refinement-prompt" className="text-sm font-medium mb-2 block">
                  How would you like to refine this objective?
                </Label>
                <Textarea
                  id="refinement-prompt"
                  placeholder="E.g., Make it more detailed, focus on team collaboration, add specific timelines..."
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  className="min-h-[100px]"
                  data-testid="input-refinement-prompt"
                />
              </div>

              {/* Suggestion chips */}
              <div>
                <Label className="text-sm font-medium mb-2 block">Quick Suggestions</Label>
                <div className="flex flex-wrap gap-2">
                  {REFINEMENT_SUGGESTIONS.map((suggestion) => (
                    <Button
                      key={suggestion}
                      variant="outline"
                      size="sm"
                      onClick={() => setPrompt(suggestion)}
                      className="text-xs"
                      data-testid={`button-suggestion-${suggestion.toLowerCase().replace(/\s+/g, '-')}`}
                    >
                      {suggestion}
                    </Button>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Comparison view */}
              <div className="grid grid-cols-2 gap-4">
                {renderObjectiveCard(objective, 'Current Version')}
                {renderObjectiveCard(refinedObjective, 'Refined Version', true)}
              </div>
            </>
          )}
        </div>

        <DialogFooter className="flex gap-2">
          {!refinedObjective ? (
            <>
              <Button
                variant="outline"
                onClick={handleCancel}
                disabled={refineMutation.isPending}
                data-testid="button-cancel-refinement"
              >
                Cancel
              </Button>
              <Button
                onClick={handleRefine}
                disabled={refineMutation.isPending || !prompt.trim()}
                className="min-w-[120px]"
                data-testid="button-generate-refinement"
              >
                {refineMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Refining...
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-2 h-4 w-4" />
                    Refine
                  </>
                )}
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="outline"
                onClick={() => setRefinedObjective(null)}
                data-testid="button-refine-again"
              >
                Refine Again
              </Button>
              <Button
                variant="outline"
                onClick={handleCancel}
                data-testid="button-keep-current"
              >
                <X className="mr-2 h-4 w-4" />
                Keep Current
              </Button>
              <Button
                onClick={handleAccept}
                className="bg-green-600 hover:bg-green-700"
                data-testid="button-use-refined"
              >
                <Check className="mr-2 h-4 w-4" />
                Use Refined Version
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}