import { useEffect, useState } from 'react';
import { useWebhookLogs } from '@/hooks/useWebhookLogs';
import { Button } from '@/components/ui/button';
import { ExternalLink, CheckCircle, AlertCircle, RefreshCw } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';

interface WebhookStatusProps {
  meetingId: number;
  onSuccess?: (chatUrl: string) => void;
  compact?: boolean;
}

export function WebhookStatus({ meetingId, onSuccess, compact = true }: WebhookStatusProps) {
  const { logs, loading, error, getLatestSuccessfulLog, retryWebhook } = useWebhookLogs(meetingId);
  const [retrying, setRetrying] = useState(false);
  const { toast } = useToast();

  const latestLog = logs[0];
  const successfulLog = getLatestSuccessfulLog();

  useEffect(() => {
    if (successfulLog?.responseData?.chatUrl && onSuccess) {
      onSuccess(successfulLog.responseData.chatUrl);
    }
  }, [successfulLog, onSuccess]);

  if (loading) {
    return null;
  }

  if (!latestLog) {
    return null;
  }

  const handleRetry = async () => {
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
              >
                Open Chat URL <ExternalLink className="w-3 h-3 ml-1" />
              </a>
            </div>
          ),
        });
        if (onSuccess) {
          onSuccess(result.responseData.chatUrl);
        }
      }
    } catch (err) {
      toast({
        title: "❌ Retry Failed",
        description: err instanceof Error ? err.message : 'Failed to retry webhook',
        variant: "destructive"
      });
    } finally {
      setRetrying(false);
    }
  };

  if (compact) {
    // Compact view for table rows
    if (successfulLog?.responseData?.chatUrl) {
      return (
        <Button
          variant="ghost"
          size="sm"
          className="h-7 px-2 text-green-700 hover:bg-green-50"
          onClick={(e) => {
            e.stopPropagation();
            window.open(successfulLog.responseData.chatUrl, '_blank');
          }}
          title="Open CRO Bot Chat"
        >
          <CheckCircle className="w-3 h-3 mr-1" />
          Chat
          <ExternalLink className="w-3 h-3 ml-1" />
        </Button>
      );
    } else if (latestLog.status === 'failed') {
      return (
        <Button
          variant="ghost"
          size="sm"
          className="h-7 px-2 text-red-700 hover:bg-red-50"
          onClick={(e) => {
            e.stopPropagation();
            handleRetry();
          }}
          disabled={retrying}
          title={`Failed: ${latestLog.errorMessage || 'Unknown error'}. Click to retry.`}
        >
          {retrying ? (
            <RefreshCw className="w-3 h-3 mr-1 animate-spin" />
          ) : (
            <AlertCircle className="w-3 h-3 mr-1" />
          )}
          Retry
        </Button>
      );
    }
    return null;
  }

  // Full view for modals/details
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <div className="text-sm font-medium">CRO Bot Status</div>
        {latestLog.status === 'success' && (
          <span className="text-xs text-green-600 flex items-center">
            <CheckCircle className="w-3 h-3 mr-1" />
            Sent Successfully
          </span>
        )}
        {latestLog.status === 'failed' && (
          <span className="text-xs text-red-600 flex items-center">
            <AlertCircle className="w-3 h-3 mr-1" />
            Failed to Send
          </span>
        )}
      </div>
      
      {successfulLog?.responseData?.chatUrl && (
        <a 
          href={successfulLog.responseData.chatUrl} 
          target="_blank" 
          rel="noopener noreferrer"
          className="inline-flex items-center text-blue-600 hover:underline text-sm"
        >
          Open Chat in CRO Bot
          <ExternalLink className="w-3 h-3 ml-1" />
        </a>
      )}
      
      {latestLog.status === 'failed' && (
        <div className="space-y-2">
          <p className="text-xs text-red-600">{latestLog.errorMessage || 'Unknown error'}</p>
          <Button
            size="sm"
            variant="outline"
            onClick={handleRetry}
            disabled={retrying}
            className="text-xs"
          >
            {retrying ? (
              <>
                <RefreshCw className="w-3 h-3 mr-1 animate-spin" />
                Retrying...
              </>
            ) : (
              <>
                <RefreshCw className="w-3 h-3 mr-1" />
                Retry Send
              </>
            )}
          </Button>
        </div>
      )}
      
      {logs.length > 1 && (
        <div className="text-xs text-gray-500">
          {logs.length} total attempts
        </div>
      )}
    </div>
  );
}