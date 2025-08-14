// End Step: Simple thank you message for shared analysis workflow completion
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { 
  CheckCircle,
  Loader2,
  Heart,
  Briefcase
} from 'lucide-react';
import { JobInviteModal } from '../job-invite/JobInviteModal';

interface StepFinalReviewProps {
  shareToken: string;
  workflowData: any;
  onDataChange: (data: any) => void;
  onComplete: () => void;
  onBack: () => void;
  isCompleting?: boolean;
}

export function StepFinalReview({
  shareToken,
  workflowData,
  onDataChange,
  onComplete,
  onBack,
  isCompleting = false
}: StepFinalReviewProps) {
  const step1Data = workflowData.step1 || {};
  const [isJobInviteModalOpen, setIsJobInviteModalOpen] = useState(false);



  const handleCompleteAnalysis = () => {
    onDataChange({ reviewed: true, reviewedAt: new Date() });
    onComplete();
    // Redirect to tradieva.com.au after completion
    window.location.href = 'http://tradieva.com.au/';
  };

  return (
    <>
      <div className="max-w-2xl mx-auto">
        {/* Simple Thank You Message */}
        <Card className="border-0 shadow-lg relative">
          {/* Job Invite Trigger - Blue Circle Icon */}
          <button
            onClick={() => setIsJobInviteModalOpen(true)}
            className="absolute top-4 right-4 w-12 h-12 bg-blue-600 hover:bg-blue-700 rounded-full flex items-center justify-center shadow-lg transition-all duration-200 hover:scale-105"
            title="Create Job Invite"
          >
            <Briefcase className="w-6 h-6 text-white" />
          </button>

          <CardContent className="p-12 text-center space-y-8">
            <div className="space-y-4">
              <div className="flex justify-center">
                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
                  <Heart className="w-8 h-8 text-green-600" />
                </div>
              </div>
              
              <h2 className="text-3xl font-bold text-gray-900">
                Thank You!
              </h2>
              
              <p className="text-lg text-gray-600 max-w-md mx-auto leading-relaxed">
                We really appreciate you taking the time to complete this analysis. 
                Your responses help us understand how to best support your business goals.
              </p>
              

            </div>

            {/* Completion Button */}
            <div className="pt-6">
              <Button 
                onClick={handleCompleteAnalysis}
                disabled={isCompleting}
                className="px-8 py-3 bg-green-600 hover:bg-green-700 text-lg"
              >
                {isCompleting ? (
                  <Loader2 className="w-5 h-5 animate-spin mr-2" />
                ) : (
                  <CheckCircle className="w-5 h-5 mr-2" />
                )}
                Complete
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Job Invite Modal */}
      <JobInviteModal
        isOpen={isJobInviteModalOpen}
        onClose={() => setIsJobInviteModalOpen(false)}
        shareToken={shareToken}
        workflowData={workflowData}
      />
    </>
  );
}