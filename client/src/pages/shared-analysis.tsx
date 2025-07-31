// Temporary simplified shared analysis page to fix infinite loop issues
import { useParams } from 'wouter';
import { SimpleStepRoleObjectives } from '@/components/shared-analysis/SimpleStepRoleObjectives';

interface SharedAnalysisProps {
  meetingId?: number;
}

export default function SharedAnalysis({ meetingId }: SharedAnalysisProps) {
  const { token } = useParams();

  // If meetingId is provided as prop, show notice
  if (meetingId) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md">
          <h1 className="text-xl font-semibold mb-2">Feature Temporarily Unavailable</h1>
          <p className="text-gray-600">
            Direct meeting access is temporarily disabled while we fix some technical issues.
            Please use the share token URL instead.
          </p>
        </div>
      </div>
    );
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

  // Show simplified Step 4 enhanced objectives
  return (
    <div className="min-h-screen bg-gray-50 py-8">
      <SimpleStepRoleObjectives shareToken={token} />
    </div>
  );
}