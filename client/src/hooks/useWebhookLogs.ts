import { useState, useEffect } from 'react';
import { apiRequest } from '@/lib/queryClient';

interface WebhookLog {
  id: number;
  meetingId: number;
  webhookUrl: string;
  status: string;
  statusCode: number | null;
  errorMessage: string | null;
  retryCount: number;
  requestPayload: {
    clientName: string;
    clientEmail: string;
    clientMobile: string;
    clientGhlContactId?: string;
    clientMeetingId?: string;
    clientMeetingTitle?: string;
    clientMeetingDate?: string;
    clientMeetingParticipants?: string;
    zoomTranscript: string;
  };
  responseData: {
    success: boolean;
    conversationId?: string;
    chatUrl?: string;
    message?: string;
    error?: string;
  } | null;
  sentAt: Date | null;
  responseReceivedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export function useWebhookLogs(meetingId: number | null) {
  const [logs, setLogs] = useState<WebhookLog[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchLogs = async () => {
    if (!meetingId) {
      setLogs([]);
      return;
    }
    
    setLoading(true);
    setError(null);
    
    try {
      const response = await apiRequest(`/api/cro-webhook/logs/${meetingId}`);
      if (response.success && response.logs) {
        setLogs(response.logs);
      } else {
        setLogs([]);
      }
    } catch (err) {
      console.error('Error fetching webhook logs:', err);
      setError(err instanceof Error ? err.message : 'Failed to fetch webhook logs');
      setLogs([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [meetingId]);

  const getLatestSuccessfulLog = () => {
    return logs.find(log => (log.status === 'success' || log.status === 'sent') && log.responseData?.chatUrl);
  };

  const retryWebhook = async (logId: number) => {
    try {
      const response = await apiRequest(`/api/cro-webhook/retry/${logId}`, {
        method: 'POST'
      });
      
      if (response.success && response.webhookLog) {
        // Update the logs with the new response
        setLogs(prevLogs => 
          prevLogs.map(log => 
            log.id === logId ? response.webhookLog : log
          )
        );
        return response.webhookLog;
      }
      throw new Error('Failed to retry webhook');
    } catch (err) {
      console.error('Error retrying webhook:', err);
      throw err;
    }
  };

  return {
    logs,
    loading,
    error,
    getLatestSuccessfulLog,
    retryWebhook,
    refreshLogs: fetchLogs
  };
}