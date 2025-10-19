import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Loader2, CheckCircle, XCircle } from 'lucide-react';

interface SectionRefinementDialogProps {
  open: boolean;
  onClose: () => void;
  section: {
    id: string;
    title: string;
    content: string;
  } | null;
  shareToken: string;
  onRefinementComplete?: (sectionId: string, refinedContent: string) => void;
}

export function SectionRefinementDialog({
  open,
  onClose,
  section,
  shareToken,
  onRefinementComplete
}: SectionRefinementDialogProps) {
  const [refinementPrompt, setRefinementPrompt] = useState('');
  const [isRefining, setIsRefining] = useState(false);
  const [refinedVersion, setRefinedVersion] = useState<string | null>(null);
  const [showComparison, setShowComparison] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleRefine = async () => {
    if (!section || !refinementPrompt.trim()) return;

    setIsRefining(true);
    setError(null);

    try {
      const response = await fetch(`/api/shared-analysis-workflow/${shareToken}/refine-section`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sectionId: section.id,
          sectionTitle: section.title,
          currentContent: section.content,
          refinementPrompt: refinementPrompt.trim()
        })
      });

      if (response.ok) {
        const data = await response.json();
        setRefinedVersion(data.refinedContent);
        setShowComparison(true);
      } else {
        const errorData = await response.json();
        setError(errorData.message || 'Failed to refine section');
      }
    } catch (error) {
      console.error('Error refining section:', error);
      setError('An error occurred while refining the section');
    } finally {
      setIsRefining(false);
    }
  };

  const handleAcceptRefinement = () => {
    if (refinedVersion && section && onRefinementComplete) {
      onRefinementComplete(section.id, refinedVersion);
      handleClose();
    }
  };

  const handleClose = () => {
    setRefinementPrompt('');
    setRefinedVersion(null);
    setShowComparison(false);
    setError(null);
    onClose();
  };

  if (!section) return null;

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto">
        {!showComparison ? (
          <>
            <DialogHeader>
              <DialogTitle>Refine Section: {section.title}</DialogTitle>
              <DialogDescription>
                Provide instructions on how you'd like to refine this section.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 mt-4">
              {/* Current Content Preview */}
              <div>
                <Label className="text-sm font-medium mb-2">Current Content</Label>
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 max-h-48 overflow-y-auto">
                  <pre className="font-mono text-xs whitespace-pre-wrap">
                    {section.content}
                  </pre>
                </div>
              </div>

              {/* Refinement Prompt Input */}
              <div>
                <Label htmlFor="refinement-prompt" className="text-sm font-medium mb-2">
                  How would you like to refine this section?
                </Label>
                <Textarea
                  id="refinement-prompt"
                  placeholder="e.g., Make this more concise, Add more technical details, Focus on business impact..."
                  value={refinementPrompt}
                  onChange={(e) => setRefinementPrompt(e.target.value)}
                  className="min-h-[100px]"
                  disabled={isRefining}
                />
              </div>

              {/* Error Message */}
              {error && (
                <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded">
                  {error}
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={handleClose} disabled={isRefining}>
                  Cancel
                </Button>
                <Button 
                  onClick={handleRefine} 
                  disabled={!refinementPrompt.trim() || isRefining}
                >
                  {isRefining ? (
                    <>
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                      Refining...
                    </>
                  ) : (
                    'Refine Section'
                  )}
                </Button>
              </div>
            </div>
          </>
        ) : (
          /* Comparison View */
          <>
            <DialogHeader>
              <DialogTitle>Review Refinement: {section.title}</DialogTitle>
              <DialogDescription>
                Compare the original and refined versions. Choose which one to keep.
              </DialogDescription>
            </DialogHeader>

            <div className="mt-4 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                {/* Current Version */}
                <div>
                  <div className="flex items-center mb-2">
                    <Label className="text-sm font-medium">Current Version</Label>
                  </div>
                  <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 h-96 overflow-y-auto">
                    <pre className="font-mono text-xs whitespace-pre-wrap">
                      {section.content}
                    </pre>
                  </div>
                </div>

                {/* Refined Version */}
                <div>
                  <div className="flex items-center mb-2">
                    <Label className="text-sm font-medium">Refined Version</Label>
                    <span className="ml-2 px-2 py-1 bg-green-100 text-green-700 text-xs rounded">New</span>
                  </div>
                  <div className="bg-green-50 border border-green-200 rounded-lg p-4 h-96 overflow-y-auto">
                    <pre className="font-mono text-xs whitespace-pre-wrap">
                      {refinedVersion}
                    </pre>
                  </div>
                </div>
              </div>

              {/* Selection Buttons */}
              <div className="flex justify-end gap-3 border-t pt-4">
                <Button 
                  variant="outline"
                  onClick={handleClose}
                  className="gap-2"
                >
                  <XCircle className="w-4 h-4" />
                  Keep Current
                </Button>
                <Button 
                  variant="default"
                  onClick={handleAcceptRefinement}
                  className="gap-2 bg-green-600 hover:bg-green-700"
                >
                  <CheckCircle className="w-4 h-4" />
                  Accept Refined Version
                </Button>
              </div>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}