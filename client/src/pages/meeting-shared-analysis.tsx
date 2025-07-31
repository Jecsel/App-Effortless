// Meeting-based shared analysis page for testing AI auto-population
import { useParams } from 'wouter';
import { SharedAnalysisWorkflow } from '@/components/shared-analysis/SharedAnalysisWorkflow';

export default function MeetingSharedAnalysis() {
  const { meetingId } = useParams();

  if (!meetingId) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center max-w-md">
          <h1 className="text-xl font-semibold mb-2">Invalid Meeting ID</h1>
          <p className="text-gray-600">
            Please provide a valid meeting ID to access the shared analysis workflow.
          </p>
        </div>
      </div>
    );
  }

  // Use meeting ID directly for testing the AI auto-population system
  return <SharedAnalysisWorkflow meetingId={parseInt(meetingId)} />;
}