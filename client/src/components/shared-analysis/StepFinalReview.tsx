// End Step: Simple thank you message for shared analysis workflow completion
import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  CheckCircle,
  Loader2,
  Heart,
  AlertTriangle,
  RefreshCw,
  AlertCircle,
  CheckCircle2
} from 'lucide-react';

interface StepFinalReviewProps {
  shareToken: string;
  workflowData: any;
  ghlContactId?: string; // Add GHL contact ID prop
  onDataChange: (data: any) => void;
  onComplete: () => Promise<any>; // Returns promise with sync status
  onBack: () => void;
  isCompleting?: boolean;
}

export function StepFinalReview({
  shareToken,
  workflowData,
  ghlContactId,
  onDataChange,
  onComplete,
  onBack,
  isCompleting = false
}: StepFinalReviewProps) {
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isRetrying, setIsRetrying] = useState(false);
  const [finalGhlContactId, setFinalGhlContactId] = useState<string | null>(ghlContactId || null);
  const [isInitializing, setIsInitializing] = useState(true);
  
  // Check if tasks have been synced from Step 5
  const isTasksSynced = workflowData?.tasksSyncedToTaskSync || 
                        workflowData?.taskSyncStatus?.success || 
                        workflowData?.taskSyncedAt !== null;
  
  // Set initialization complete after component mounts
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsInitializing(false);
    }, 500); // Small delay to ensure smooth transition
    
    return () => clearTimeout(timer);
  }, []);

  const handleCompleteAnalysis = async () => {
    // Clear any previous errors
    setSyncError(null);
    
    // Mark as reviewed
    onDataChange({ reviewed: true, reviewedAt: new Date() });
    
    try {
      // Call onComplete which returns a promise with sync status
      // The onComplete should be the completeWorkflow function that waits for sync
      console.log('[StepFinalReview] Calling onComplete...');
      const result = await onComplete();
      console.log('[StepFinalReview] Complete result:', result);
      
      // Update the GHL contact ID from the completion response
      if (result && result.ghlContactId) {
        console.log('[StepFinalReview] Got GHL contact ID from completion:', result.ghlContactId);
        setFinalGhlContactId(result.ghlContactId);
      }
      
      // Extract redirect data from result
      const contactId = result?.ghlContactId || finalGhlContactId;
      const croBotChatUrl = result?.croBotChatUrl;
      
      // Check if there was a sync error in the result
      if (result && result.syncStatus && !result.syncStatus.success) {
        setSyncError('Tasks could not be synced automatically. You can continue or try again.');
        // Still allow redirect after a delay, but show warning
        console.log('[StepFinalReview] Redirecting with warning:', { contactId, croBotChatUrl });
        setTimeout(() => {
          redirectToContact(contactId, croBotChatUrl);
        }, 3000);
      } else {
        // Sync was successful, redirect normally
        console.log('[StepFinalReview] Redirecting after success:', { contactId, croBotChatUrl });
        setTimeout(() => {
          redirectToContact(contactId, croBotChatUrl);
        }, 1500);
      }
    } catch (error) {
      // Network or other error occurred
      setSyncError('Unable to complete workflow. Please try again.');
      console.error('[StepFinalReview] Completion error:', error);
    }
  };
  
  const handleRetry = async () => {
    setIsRetrying(true);
    setSyncError(null);
    await handleCompleteAnalysis();
    setIsRetrying(false);
  };
  
  const redirectToContact = (contactId?: string | null, croBotChatUrl?: string | null) => {
    // Priority 1: Use CRO Bot chatUrl if available
    if (croBotChatUrl) {
      console.log('[StepFinalReview] Redirecting to CRO Bot chat:', croBotChatUrl);
      window.location.href = croBotChatUrl;
      return;
    }
    
    // Priority 2: Use passed contactId or fall back to state for TaskSync redirect
    const idToUse = contactId || finalGhlContactId;
    
    // Build dynamic redirect URL based on environment
    const isDevelopment = window.location.hostname.includes('replit.dev');
    const contactPath = idToUse ? `/contact/${idToUse}` : '/';
    
    let redirectUrl: string;
    if (isDevelopment) {
      redirectUrl = `https://6c4ba538-61ee-4f05-b8be-fde6a469dfcc-00-14y0txfdks7yg.spock.replit.dev${contactPath}`;
    } else {
      redirectUrl = `https://task-flow-sync.replit.app${contactPath}`;
    }
    
    console.log('[StepFinalReview] Redirecting to TaskSync:', redirectUrl);
    window.location.href = redirectUrl;
  };

  // Show loading spinner while initializing
  if (isInitializing) {
    return (
      <div className="max-w-2xl mx-auto">
        <Card className="border-0 shadow-lg">
          <CardContent className="p-12 text-center">
            <div className="flex flex-col items-center space-y-4">
              <Loader2 className="w-10 h-10 animate-spin text-blue-600" />
              <p className="text-lg text-gray-600">Loading final review...</p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto">
      {/* Sync Status Alert */}
      {isTasksSynced ? (
        <Alert className="mb-4 border-green-200 bg-green-50">
          <CheckCircle2 className="h-4 w-4 text-green-600" />
          <AlertDescription className="text-green-800">
            Tasks have been successfully synced to TaskSync in Step 5. You can now complete the workflow.
          </AlertDescription>
        </Alert>
      ) : (
        <Alert className="mb-4 border-orange-200 bg-orange-50">
          <AlertCircle className="h-4 w-4 text-orange-600" />
          <AlertDescription className="text-orange-800">
            Tasks have not been synced yet. Please return to Step 5 and click "Approve & Sync Tasks" before completing the workflow.
          </AlertDescription>
        </Alert>
      )}
      
      {/* Error Alert if sync failed */}
      {syncError && (
        <Alert className="mb-4 border-yellow-200 bg-yellow-50">
          <AlertTriangle className="h-4 w-4 text-yellow-600" />
          <AlertDescription className="text-yellow-800">
            {syncError}
            {syncError.includes('continue') && (
              <Button
                onClick={handleRetry}
                disabled={isRetrying}
                variant="outline"
                size="sm"
                className="ml-4"
              >
                {isRetrying ? (
                  <Loader2 className="w-3 h-3 animate-spin mr-1" />
                ) : (
                  <RefreshCw className="w-3 h-3 mr-1" />
                )}
                Try Again
              </Button>
            )}
          </AlertDescription>
        </Alert>
      )}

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
            

          </div>

          {/* Completion Button */}
          <div className="pt-6">
            {!isTasksSynced && (
              <p className="text-sm text-orange-600 mb-3">
                Please complete the task sync in Step 5 before finishing.
              </p>
            )}
            <Button 
              onClick={handleCompleteAnalysis}
              disabled={!isTasksSynced || isCompleting || isRetrying}
              className="px-8 py-3 bg-green-600 hover:bg-green-700 text-lg disabled:opacity-50"
            >
              {(isCompleting || isRetrying) ? (
                <Loader2 className="w-5 h-5 animate-spin mr-2" />
              ) : (
                <CheckCircle className="w-5 h-5 mr-2" />
              )}
              {isCompleting ? 'Completing Workflow...' : 'Complete'}
            </Button>
            
            {/* Redirect URL Display - Always visible */}
            <p className="mt-3 text-sm text-gray-500">
              {isTasksSynced ? 'Will redirect to:' : 'After task sync, will redirect to:'} {' '}
              <span className="font-mono text-xs break-all">
                {window.location.hostname.includes('replit.dev') ? 
                  `https://6c4ba538-61ee-4f05-b8be-fde6a469dfcc-00-14y0txfdks7yg.spock.replit.dev/contact/${finalGhlContactId || ghlContactId || '[Pending]'}` : 
                  `https://task-flow-sync.replit.app/contact/${finalGhlContactId || ghlContactId || '[Pending]'}`
                }
              </span>
            </p>
            
            {!isTasksSynced && (
              <div className="mt-4">
                <Button 
                  onClick={onBack}
                  variant="outline"
                  className="px-6 py-2"
                >
                  Back to Step 5
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}