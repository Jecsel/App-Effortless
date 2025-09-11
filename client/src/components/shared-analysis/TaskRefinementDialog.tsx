import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Sparkles, Loader2, X, Check } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';

const REFINEMENT_SUGGESTIONS = [
  'Make it more specific and actionable',
  'Add step-by-step instructions',
  'Include tools and systems to use',
  'Add measurable outcomes',
  'Specify timeline and deliverables',
  'Focus on delegation readiness',
];

interface TaskDisplay {
  title: string;
  description: string;
  category: string;
  impactRating?: number;
  effortRating?: number;
  estimatedHours?: number;
  priority?: string;
  delegationScore?: number;
}

interface TaskRefinementDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  task: TaskDisplay;
  taskIndex: number;
  shareToken: string;
  meetingId?: number;
  onAcceptRefinement: (refinedTask: TaskDisplay) => void;
}

export function TaskRefinementDialog({
  open,
  onOpenChange,
  task,
  taskIndex,
  shareToken,
  meetingId,
  onAcceptRefinement,
}: TaskRefinementDialogProps) {
  const [prompt, setPrompt] = useState('');
  const [refinedTask, setRefinedTask] = useState<TaskDisplay | null>(null);
  const { toast } = useToast();

  const refineMutation = useMutation({
    mutationFn: async () => {
      const response = await apiRequest(
        `/api/share-analysis/shared-workflow/${shareToken}/step/5/tasks/${taskIndex}/refine`,
        {
          method: 'POST',
          data: {
            prompt,
            task,
            meetingId,
          },
        }
      );
      return response;
    },
    onSuccess: (data) => {
      if (data.success && data.refinedTask) {
        setRefinedTask(data.refinedTask);
      } else {
        throw new Error(data.message || 'Failed to refine task');
      }
    },
    onError: (error: Error) => {
      toast({
        title: 'Refinement Failed',
        description: error.message || 'Unable to refine the task. Please try again.',
        variant: 'destructive',
      });
    },
  });

  const handleRefine = () => {
    if (!prompt.trim()) {
      toast({
        title: 'Prompt Required',
        description: 'Please enter instructions for how to refine this task.',
        variant: 'destructive',
      });
      return;
    }
    refineMutation.mutate();
  };

  const handleAccept = () => {
    if (refinedTask) {
      // Validate structure before accepting
      if (!refinedTask.title || !refinedTask.description || !refinedTask.category) {
        toast({
          title: 'Invalid Structure',
          description: 'The refined task must have a title, description, and category.',
          variant: 'destructive',
        });
        return;
      }
      
      onAcceptRefinement(refinedTask);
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
    setRefinedTask(null);
    refineMutation.reset();
  };

  const renderTaskCard = (taskData: TaskDisplay, title: string, isRefined = false) => {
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
            <p className="text-sm font-medium text-muted-foreground mb-1">Task Title</p>
            <p className="text-sm font-semibold">{taskData.title}</p>
          </div>
          
          <div>
            <p className="text-sm font-medium text-muted-foreground mb-1">Description</p>
            <p className="text-sm text-muted-foreground">{taskData.description}</p>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <p className="text-xs font-medium text-muted-foreground mb-1">Category</p>
              <Badge variant="outline" className="text-xs">
                {taskData.category}
              </Badge>
            </div>
            {taskData.priority && (
              <div>
                <p className="text-xs font-medium text-muted-foreground mb-1">Priority</p>
                <Badge 
                  variant={taskData.priority.toLowerCase() === 'high' ? 'destructive' : 
                          taskData.priority.toLowerCase() === 'medium' ? 'default' : 'secondary'} 
                  className="text-xs"
                >
                  {taskData.priority}
                </Badge>
              </div>
            )}
          </div>

          {(taskData.impactRating !== undefined || taskData.effortRating !== undefined) && (
            <div className="grid grid-cols-3 gap-2 text-xs">
              {taskData.impactRating !== undefined && (
                <div>
                  <span className="text-muted-foreground">Impact:</span>
                  <span className="ml-1 font-medium">{taskData.impactRating}/10</span>
                </div>
              )}
              {taskData.effortRating !== undefined && (
                <div>
                  <span className="text-muted-foreground">Effort:</span>
                  <span className="ml-1 font-medium">{taskData.effortRating}/10</span>
                </div>
              )}
              {taskData.delegationScore !== undefined && (
                <div>
                  <span className="text-muted-foreground">Delegation:</span>
                  <span className="ml-1 font-medium">{taskData.delegationScore}/10</span>
                </div>
              )}
            </div>
          )}

          {taskData.estimatedHours !== undefined && (
            <div className="text-xs">
              <span className="text-muted-foreground">Estimated Hours/Week:</span>
              <span className="ml-1 font-medium">{taskData.estimatedHours}</span>
            </div>
          )}
        </CardContent>
      </Card>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto" data-testid="dialog-refine-task">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-yellow-500" />
            Refine Task #{taskIndex + 1}
          </DialogTitle>
          <DialogDescription>
            Provide instructions to refine this task. The AI will maintain the core intent while making it more specific and actionable.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {!refinedTask ? (
            <>
              {/* Current task preview */}
              <div>
                <Label className="text-sm font-medium mb-2 block">Current Task</Label>
                <Card>
                  <CardContent className="pt-4">
                    <p className="text-sm font-semibold mb-2">{task.title}</p>
                    <p className="text-sm text-muted-foreground">{task.description}</p>
                    <div className="mt-3 flex gap-3 text-xs text-muted-foreground">
                      <Badge variant="outline">{task.category}</Badge>
                      {task.priority && (
                        <Badge variant="secondary">{task.priority}</Badge>
                      )}
                      {task.estimatedHours !== undefined && (
                        <span>{task.estimatedHours} hrs/week</span>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Refinement prompt */}
              <div>
                <Label htmlFor="refinement-prompt" className="text-sm font-medium mb-2 block">
                  How would you like to refine this task?
                </Label>
                <Textarea
                  id="refinement-prompt"
                  placeholder="E.g., Make it more specific, add step-by-step instructions, include tools to use..."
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
                {renderTaskCard(task, 'Current Version')}
                {renderTaskCard(refinedTask, 'Refined Version', true)}
              </div>
            </>
          )}
        </div>

        <DialogFooter>
          {!refinedTask ? (
            <>
              <Button
                variant="outline"
                onClick={handleCancel}
                data-testid="button-cancel"
              >
                Cancel
              </Button>
              <Button
                onClick={handleRefine}
                disabled={refineMutation.isPending || !prompt.trim()}
                data-testid="button-refine"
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
                onClick={() => setRefinedTask(null)}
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