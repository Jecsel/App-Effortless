import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Eye, RefreshCw } from "lucide-react";

interface AnalysisOptionsModalProps {
  isOpen: boolean;
  meetingTitle: string;
  onClose: () => void;
  onViewAnalysis: () => void;
  onClearAndReanalyze: () => void;
}

export function AnalysisOptionsModal({
  isOpen,
  meetingTitle,
  onClose,
  onViewAnalysis,
  onClearAndReanalyze
}: AnalysisOptionsModalProps) {
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Analysis Already Exists</DialogTitle>
          <DialogDescription className="pt-2">
            An analysis for "<span className="font-medium">{meetingTitle}</span>" already exists. 
            What would you like to do?
          </DialogDescription>
        </DialogHeader>
        
        <div className="flex flex-col gap-3 mt-4">
          <Button
            onClick={onViewAnalysis}
            className="w-full justify-start"
            variant="default"
            data-testid="button-view-analysis"
          >
            <Eye className="mr-2 h-4 w-4" />
            View Analysis
            <span className="ml-auto text-xs opacity-75">Open existing results</span>
          </Button>
          
          <Button
            onClick={onClearAndReanalyze}
            className="w-full justify-start"
            variant="outline"
            data-testid="button-clear-reanalyze"
          >
            <RefreshCw className="mr-2 h-4 w-4" />
            Clear & Re-analyze
            <span className="ml-auto text-xs opacity-75">Generate fresh analysis</span>
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}