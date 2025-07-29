// Complete 6-step shared analysis workflow implementation
// Updated shared analysis page with comprehensive 6-step workflow system
import { useParams } from 'wouter';
import { SharedAnalysisWorkflow } from '@/components/shared-analysis/SharedAnalysisWorkflow';

export default function SharedAnalysis() {
  const { token } = useParams();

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