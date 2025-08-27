import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { toast } from '@/hooks/use-toast';
import { apiRequest } from '@/lib/queryClient';

export default function TestSms() {
  const [isSending, setIsSending] = useState(false);

  const sendTestSms = async () => {
    setIsSending(true);
    try {
      const response = await apiRequest('/api/share-analysis/test-sms', {
        method: 'POST',
        data: {
          phoneNumber: '+61405656319',
          message: 'Hello from EVA'
        }
      });

      if (response.success) {
        toast({
          title: 'Test SMS Sent',
          description: `Message sent successfully to ${response.to}`,
        });
      } else {
        toast({
          title: 'Failed to Send SMS',
          description: response.message || 'Unknown error occurred',
          variant: 'destructive',
        });
      }
    } catch (error) {
      console.error('SMS Error:', error);
      toast({
        title: 'Error',
        description: 'Failed to send test SMS',
        variant: 'destructive',
      });
    }
    setIsSending(false);
  };

  return (
    <div className="container mx-auto p-4">
      <h1 className="text-2xl font-bold mb-4">SMS Test Page</h1>
      <div className="space-y-4">
        <p>Click the button below to send a test SMS to +61405656319 with message "Hello from EVA"</p>
        <Button onClick={sendTestSms} disabled={isSending}>
          {isSending ? 'Sending...' : 'Send Test SMS'}
        </Button>
      </div>
    </div>
  );
}