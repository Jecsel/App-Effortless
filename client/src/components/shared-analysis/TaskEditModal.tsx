import { useState, useEffect } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Slider } from '@/components/ui/slider';
import { Badge } from '@/components/ui/badge';
import { AlertCircle, TrendingUp, TrendingDown, Target, Zap } from 'lucide-react';
import {
  Alert,
  AlertDescription,
} from '@/components/ui/alert';

interface KeyTask {
  title: string;
  description: string;
  impactRating: number;
  effortRating: number;
  estimatedHours?: number;
  priority?: 'high' | 'medium' | 'low';
}

interface TaskEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  task: KeyTask | null;
  onSave: (task: KeyTask) => void;
  onDelete?: () => void;
  isNew?: boolean;
}

export function TaskEditModal({
  isOpen,
  onClose,
  task,
  onSave,
  onDelete,
  isNew = false,
}: TaskEditModalProps) {
  const [editedTask, setEditedTask] = useState<KeyTask>({
    title: '',
    description: '',
    impactRating: 5,
    effortRating: 5,
    estimatedHours: 10,
  });

  // Update internal state when task prop changes
  useEffect(() => {
    if (task) {
      setEditedTask(task);
    } else if (isNew) {
      // Reset for new task
      setEditedTask({
        title: '',
        description: '',
        impactRating: 5,
        effortRating: 5,
        estimatedHours: 10,
      });
    }
  }, [task, isNew]);

  const delegationScore = editedTask.impactRating - editedTask.effortRating;
  
  const getDelegationRecommendation = () => {
    if (delegationScore >= 3) {
      return {
        text: 'Excellent for delegation',
        description: 'High impact with low training effort. Perfect candidate for delegation.',
        color: 'text-green-600',
        bgColor: 'bg-green-50',
        icon: TrendingUp,
      };
    } else if (delegationScore >= 0) {
      return {
        text: 'Consider for delegation',
        description: 'Balanced impact and effort. Could be delegated with proper training.',
        color: 'text-yellow-600',
        bgColor: 'bg-yellow-50',
        icon: Target,
      };
    } else {
      return {
        text: 'Keep on your plate',
        description: 'High effort relative to impact. May be better handled personally.',
        color: 'text-red-600',
        bgColor: 'bg-red-50',
        icon: TrendingDown,
      };
    }
  };

  const recommendation = getDelegationRecommendation();
  const RecommendationIcon = recommendation.icon;

  const handleSave = () => {
    if (editedTask.title && editedTask.description) {
      onSave(editedTask);
      onClose();
    }
  };

  const canSave = editedTask.title.trim() && editedTask.description.trim();

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[600px] max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{isNew ? 'Add New Task' : 'Edit Task Details'}</DialogTitle>
          <DialogDescription>
            Define the task details and assess its delegation potential.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {/* Task Title */}
          <div className="space-y-2">
            <Label htmlFor="title">Task Title *</Label>
            <Input
              id="title"
              placeholder="Use 'Verb + Noun + Tool' format (e.g., 'Upload Payroll into Xero')"
              value={editedTask.title}
              onChange={(e) => setEditedTask({ ...editedTask, title: e.target.value })}
              className="font-medium"
            />
            <p className="text-xs text-gray-500">
              Be specific and action-oriented
            </p>
          </div>

          {/* Task Description */}
          <div className="space-y-2">
            <Label htmlFor="description">Description & Responsibilities *</Label>
            <Textarea
              id="description"
              placeholder="Describe the task, its purpose, and key responsibilities..."
              value={editedTask.description}
              onChange={(e) => setEditedTask({ ...editedTask, description: e.target.value })}
              rows={4}
              className="resize-none"
            />
            <p className="text-xs text-gray-500">
              Include context, expected outcomes, and any special requirements
            </p>
          </div>

          {/* Impact Rating */}
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <Label htmlFor="impact">
                Impact Rating
                <span className="ml-2 text-xs text-gray-500">
                  (How important for achieving objectives)
                </span>
              </Label>
              <span className="text-sm font-semibold text-blue-600">
                {editedTask.impactRating}/10
              </span>
            </div>
            <Slider
              id="impact"
              min={1}
              max={10}
              step={1}
              value={[editedTask.impactRating]}
              onValueChange={(value) => setEditedTask({ ...editedTask, impactRating: value[0] })}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-gray-400">
              <span>Low Impact</span>
              <span>Critical Impact</span>
            </div>
          </div>

          {/* Effort Rating */}
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <Label htmlFor="effort">
                Effort Rating
                <span className="ml-2 text-xs text-gray-500">
                  (How difficult to train someone)
                </span>
              </Label>
              <span className="text-sm font-semibold text-orange-600">
                {editedTask.effortRating}/10
              </span>
            </div>
            <Slider
              id="effort"
              min={1}
              max={10}
              step={1}
              value={[editedTask.effortRating]}
              onValueChange={(value) => setEditedTask({ ...editedTask, effortRating: value[0] })}
              className="w-full"
            />
            <div className="flex justify-between text-xs text-gray-400">
              <span>Easy to Train</span>
              <span>Very Complex</span>
            </div>
          </div>

          {/* Estimated Hours */}
          <div className="space-y-2">
            <Label htmlFor="hours">Estimated Hours per Week</Label>
            <Input
              id="hours"
              type="number"
              min="1"
              placeholder="10"
              value={editedTask.estimatedHours || ''}
              onChange={(e) => setEditedTask({ 
                ...editedTask, 
                estimatedHours: e.target.value ? parseInt(e.target.value) : undefined 
              })}
              className="w-32"
            />
            <p className="text-xs text-gray-500">
              Approximate time commitment required
            </p>
          </div>

          {/* Delegation Score and Recommendation */}
          <Alert className={recommendation.bgColor}>
            <RecommendationIcon className={`h-4 w-4 ${recommendation.color}`} />
            <AlertDescription className="space-y-2">
              <div className="flex items-center justify-between">
                <span className={`font-semibold ${recommendation.color}`}>
                  {recommendation.text}
                </span>
                <Badge variant="outline" className="ml-2">
                  Delegation Score: {delegationScore > 0 ? '+' : ''}{delegationScore}
                </Badge>
              </div>
              <p className="text-sm text-gray-600">
                {recommendation.description}
              </p>
            </AlertDescription>
          </Alert>
        </div>

        <DialogFooter className="flex-col sm:flex-row gap-2">
          {!isNew && onDelete && (
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                if (confirm('Are you sure you want to delete this task?')) {
                  onDelete();
                  onClose();
                }
              }}
              className="sm:mr-auto"
            >
              Delete Task
            </Button>
          )}
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button 
            type="button" 
            onClick={handleSave}
            disabled={!canSave}
          >
            {isNew ? 'Add Task' : 'Save Changes'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}