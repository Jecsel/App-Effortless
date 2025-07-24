import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Brain, X } from 'lucide-react';

interface SimpleAnalysisModalProps {
  meetingId: number;
  meetingTitle: string;
  isOpen: boolean;
  onClose: () => void;
}

export function SimpleAnalysisModal({ meetingId, meetingTitle, isOpen, onClose }: SimpleAnalysisModalProps) {
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // Debug logging
  console.log('SimpleAnalysisModal render:', { meetingId, meetingTitle, isOpen });

  const handleAnalyze = async () => {
    setIsAnalyzing(true);
    // Simulate analysis
    setTimeout(() => {
      setIsAnalyzing(false);
      alert(`AI Analysis for "${meetingTitle}"\n\nThis would start the AI analysis process for meeting ${meetingId}.\n\nFeatures:\n- TradieVA Strategy Session Analysis\n- Business Intelligence Extraction\n- Talent Profile Generation\n- Action Items Detection\n\nThe full analysis modal will be restored once TypeScript issues are resolved.`);
    }, 1000);
  };

  console.log('Rendering modal with isOpen:', isOpen);

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Brain className="w-5 h-5" />
            AI Sales Analysis
          </DialogTitle>
          <DialogDescription>
            Analyze meeting conversations with AI to extract business insights and action items.
          </DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4">
          <div>
            <h3 className="font-medium">Meeting: {meetingTitle}</h3>
            <p className="text-sm text-gray-600">Meeting ID: {meetingId}</p>
          </div>
          
          <div className="bg-blue-50 p-4 rounded-lg">
            <h4 className="font-medium text-blue-900 mb-2">AI Analysis Features</h4>
            <ul className="text-sm text-blue-800 space-y-1">
              <li>• TradieVA Strategy Session Analysis</li>
              <li>• Business Intelligence Extraction</li>
              <li>• Current Challenges Identification</li>
              <li>• Company Values & Culture Assessment</li>
              <li>• Role Specifications & KPIs</li>
              <li>• Talent Profile Generation</li>
            </ul>
          </div>
          
          <div className="flex justify-between">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={handleAnalyze} disabled={isAnalyzing}>
              {isAnalyzing ? (
                <>
                  <Brain className="w-4 h-4 mr-2 animate-pulse" />
                  Analyzing...
                </>
              ) : (
                <>
                  <Brain className="w-4 h-4 mr-2" />
                  Start AI Analysis
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}