import { useState, useEffect } from 'react';
import { useWebhookLogs } from '@/hooks/useWebhookLogs';
import { Button } from '@/components/ui/button';
import { ExternalLink, CheckCircle, AlertCircle, RefreshCw, Send } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';

interface CroBotButtonProps {
  meeting: {
    id: number;
    title: string;
  };
  onStatusChange?: (hasWebhook: boolean, chatUrl?: string) => void;
}

export function CroBotButton({ meeting, onStatusChange }: CroBotButtonProps) {
  const { logs, loading, getLatestSuccessfulLog, retryWebhook, refreshLogs } = useWebhookLogs(meeting.id);
  const [isSending, setIsSending] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const { toast } = useToast();

  const latestLog = logs[0];
  const successfulLog = getLatestSuccessfulLog();

  useEffect(() => {
    if (onStatusChange) {
      onStatusChange(!!latestLog, successfulLog?.responseData?.chatUrl);
    }
  }, [latestLog, successfulLog, onStatusChange]);

  const handleSend = async (e: React.MouseEvent) => {
    e.stopPropagation();
    
    try {
      console.log('🤖 [CRO Bot] Sending transcript to webhook:', {
        meetingId: meeting.id,
        title: meeting.title,
        timestamp: new Date().toISOString()
      });
      
      setIsSending(true);
      
      // Send to webhook
      const response = await fetch(`/api/cro-webhook/send/${meeting.id}`, {
        method: 'POST',
        credentials: 'include',
      });
      
      const result = await response.json();
      
      if (!response.ok) {
        throw new Error(result.error || 'Failed to send to CRO Bot');
      }
      
      // Show success with chat URL
      if (result.chatUrl) {
        toast({
          title: "✅ Sent to CRO Bot",
          description: (
            <div className="space-y-2">
              <p>Transcript sent successfully!</p>
              <a 
                href={result.chatUrl} 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-blue-600 hover:underline flex items-center"
                onClick={(e) => e.stopPropagation()}
              >
                Open Chat URL <ExternalLink className="w-3 h-3 ml-1" />
              </a>
            </div>
          ),
        });
        
        // Auto-open in new tab
        window.open(result.chatUrl, '_blank');
      } else {
        toast({
          title: "✅ Sent to CRO Bot",
          description: "Transcript sent successfully!",
        });
      }
      
      // Refresh the webhook logs to show the new status
      await refreshLogs();
      
    } catch (error) {
      console.error('[CRO Bot] Error:', error);
      
      let errorTitle = "❌ Failed to send to CRO Bot";
      let errorMessage = error instanceof Error ? error.message : 'Failed to send transcript';
      let showRetryHint = false;
      
      // Parse error message to provide better guidance
      if (errorMessage.toLowerCase().includes('internal server error')) {
        errorTitle = "⚠️ CRO Bot Service Issue";
        errorMessage = "The CRO Bot service is experiencing technical difficulties. Your request will be automatically retried.";
        showRetryHint = true;
      } else if (errorMessage.toLowerCase().includes('timeout')) {
        errorTitle = "⏱️ Request Timeout";
        errorMessage = "The request took too long to complete. This might be due to high load. It will be retried automatically.";
        showRetryHint = true;
      } else if (errorMessage.toLowerCase().includes('cannot connect') || errorMessage.toLowerCase().includes('econnrefused')) {
        errorTitle = "🔌 Connection Failed";
        errorMessage = "Unable to reach the CRO Bot service. It may be temporarily offline.";
        showRetryHint = true;
      } else if (errorMessage.toLowerCase().includes('404') || errorMessage.toLowerCase().includes('not found')) {
        errorTitle = "🔍 Service Not Found";
        errorMessage = "The CRO Bot webhook endpoint could not be found. Please contact support if this persists.";
      } else if (errorMessage.toLowerCase().includes('html error page')) {
        errorTitle = "⚠️ Service Error";
        errorMessage = "The CRO Bot service returned an unexpected response. Your request will be automatically retried.";
        showRetryHint = true;
      }
      
      toast({
        title: errorTitle,
        description: (
          <div className="space-y-2">
            <p>{errorMessage}</p>
            {showRetryHint && (
              <p className="text-sm opacity-75">
                🔄 This webhook will automatically retry up to 5 times with increasing delays.
              </p>
            )}
          </div>
        ),
        variant: "destructive"
      });
    } finally {
      setIsSending(false);
    }
  };

  const handleRetry = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!latestLog || latestLog.status === 'success') return;
    
    setRetrying(true);
    try {
      const result = await retryWebhook(latestLog.id);
      if (result.responseData?.chatUrl) {
        toast({
          title: "✅ Webhook Retry Successful",
          description: (
            <div className="space-y-2">
              <p>Transcript resent successfully!</p>
              <a 
                href={result.responseData.chatUrl} 
                target="_blank" 
                rel="noopener noreferrer"
                className="text-blue-600 hover:underline flex items-center"
                onClick={(e) => e.stopPropagation()}
              >
                Open Chat URL <ExternalLink className="w-3 h-3 ml-1" />
              </a>
            </div>
          ),
        });
        
        // Auto-open in new tab
        window.open(result.responseData.chatUrl, '_blank');
      }
    } catch (err) {
      let errorTitle = "❌ Retry Failed";
      let errorMessage = err instanceof Error ? err.message : 'Failed to retry webhook';
      
      // Parse error message to provide better guidance
      if (errorMessage.toLowerCase().includes('internal server error')) {
        errorTitle = "⚠️ CRO Bot Still Unavailable";
        errorMessage = "The service is still experiencing issues. It will continue retrying automatically.";
      } else if (errorMessage.toLowerCase().includes('timeout')) {
        errorTitle = "⏱️ Retry Timeout";
        errorMessage = "The retry attempt also timed out. The system will keep trying with longer delays.";
      } else if (errorMessage.toLowerCase().includes('max retries')) {
        errorTitle = "🔄 Maximum Retries Reached";
        errorMessage = "This webhook has been retried 5 times. Please contact support if you need assistance.";
      }
      
      toast({
        title: errorTitle,
        description: errorMessage,
        variant: "destructive"
      });
    } finally {
      setRetrying(false);
    }
  };

  // Loading state
  if (loading && !latestLog) {
    return null;
  }

  // If successfully sent, show chat button
  if (successfulLog?.responseData?.chatUrl) {
    return (
      <Button
        variant="outline"
        size="sm"
        className="h-7 px-2 bg-green-50 hover:bg-green-100 border-green-200 text-green-700"
        onClick={(e) => {
          e.stopPropagation();
          window.open(successfulLog.responseData!.chatUrl!, '_blank');
        }}
        title="Open CRO Bot Chat"
        data-testid={`button-cro-bot-chat-${meeting.id}`}
      >
        <CheckCircle className="w-3 h-3 mr-1" />
        Chat
        <ExternalLink className="w-3 h-3 ml-1" />
      </Button>
    );
  }

  // If failed, show retry button
  if (latestLog?.status === 'failed') {
    return (
      <Button
        variant="outline"
        size="sm"
        className="h-7 px-2 bg-red-50 hover:bg-red-100 border-red-200 text-red-700"
        onClick={handleRetry}
        disabled={retrying}
        title={`Failed: ${latestLog.errorMessage || 'Unknown error'}. Click to retry.`}
        data-testid={`button-cro-bot-retry-${meeting.id}`}
      >
        {retrying ? (
          <>
            <RefreshCw className="w-3 h-3 mr-1 animate-spin" />
            Retrying...
          </>
        ) : (
          <>
            <AlertCircle className="w-3 h-3 mr-1" />
            Retry
          </>
        )}
      </Button>
    );
  }

  // Default: Show send button
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={handleSend}
      disabled={isSending}
      className="h-7 px-2 bg-indigo-50 hover:bg-indigo-100 border-indigo-200 text-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
      title="Send transcript to CRO Bot"
      data-testid={`button-cro-bot-send-${meeting.id}`}
    >
      {isSending ? (
        <>
          <svg
            className="animate-spin h-3 w-3 mr-1"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            ></circle>
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
            ></path>
          </svg>
          Sending...
        </>
      ) : (
        <>
          <Send className="w-3 h-3 mr-1" />
          CRO Bot
        </>
      )}
    </Button>
  );
}