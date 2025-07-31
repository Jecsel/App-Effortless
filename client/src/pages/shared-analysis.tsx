// Complete 5-step shared analysis workflow implementation
// Updated shared analysis page with comprehensive 5-step workflow system
import { useParams } from 'wouter';
import { SharedAnalysisWorkflow } from '@/components/shared-analysis/SharedAnalysisWorkflow';

interface SharedAnalysisProps {
  meetingId?: number;
}

export default function SharedAnalysis({ meetingId }: SharedAnalysisProps) {
  const { token } = useParams();

  // If meetingId is provided as prop, use it (for direct meeting access)
  if (meetingId) {
    return <SharedAnalysisWorkflow meetingId={meetingId} />;
  }

  // Otherwise use token-based access
  if (!token) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md">
          <h1 className="text-xl font-semibold mb-2">Invalid Share Link</h1>
          <p className="text-gray-600">
            This share link appears to be invalid. Please check the URL and try again.
          </p>
        </div>
      </div>
    );
  }

  return <SharedAnalysisWorkflow shareToken={token} />;
}