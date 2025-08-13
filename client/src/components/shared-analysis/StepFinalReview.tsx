// End Step: Simple thank you message for shared analysis workflow completion
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { 
  CheckCircle,
  Loader2,
  Heart,
  Brain
} from 'lucide-react';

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

  // Generate a Meeting ID from shareToken for display
  const generateMeetingId = (token: string) => {
    if (!token) return '0000';
    // Take the last 8 characters of the token and convert to a number-like ID
    const lastChars = token.slice(-8);
    let id = 0;
    for (let i = 0; i < lastChars.length; i++) {
      id += lastChars.charCodeAt(i);
    }
    return (id % 9000 + 1000).toString(); // Generate a 4-digit number between 1000-9999
  };
  
  const meetingId = generateMeetingId(shareToken);

  const handleCompleteAnalysis = () => {
    onDataChange({ reviewed: true, reviewedAt: new Date() });
    onComplete();
    // Redirect to tradieva.com.au after completion
    window.location.href = 'http://tradieva.com.au/';
  };

  return (
    <div className="max-w-2xl mx-auto">
      {/* Simple Thank You Message */}
      <Card className="border-0 shadow-lg">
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
            
            <div className="pt-4">
              <p className="text-sm text-gray-500">
                Thank you, {step1Data.fullName || 'valued client'}.
              </p>
            </div>
            
            {/* Meeting ID with Brain Icon */}
            <div className="pt-6 flex items-center justify-center gap-2 text-sm text-gray-400">
              <span>Meeting {meetingId}</span>
              <Brain className="w-4 h-4 text-blue-500" />
            </div>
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
  );
}