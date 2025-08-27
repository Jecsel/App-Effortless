import axios from 'axios';

interface ClickSendMessage {
  to: string;
  body: string;
  from?: string;
}

interface ClickSendResponse {
  http_code: number;
  response_code: string;
  response_msg: string;
  data?: {
    messages?: Array<{
      message_id: string;
      status: string;
    }>;
  };
}

class ClickSendSmsService {
  private apiKey: string;
  private username: string;
  private fromNumber: string = 'APP.EVA'; // Default sender ID
  private baseUrl = 'https://rest.clicksend.com/v3';
  private initialized = false;

  constructor() {
    this.apiKey = process.env.CLICKSEND_API_KEY || '';
    this.username = process.env.CLICKSEND_USERNAME || '';
    
    if (this.apiKey && this.username) {
      this.initialized = true;
      console.log('[ClickSendService] ClickSend SMS service initialized successfully');
    } else {
      console.log('[ClickSendService] ClickSend credentials not configured');
    }
  }

  isInitialized(): boolean {
    return this.initialized;
  }

  private getAuthHeader(): string {
    return 'Basic ' + Buffer.from(`${this.username}:${this.apiKey}`).toString('base64');
  }

  async sendSms(message: ClickSendMessage): Promise<{ success: boolean; messageId?: string; error?: string }> {
    if (!this.initialized) {
      return { 
        success: false, 
        error: 'ClickSend SMS service not configured. Please add CLICKSEND_API_KEY and CLICKSEND_USERNAME to environment variables.' 
      };
    }

    try {
      // Format phone number (ensure it has country code)
      let formattedPhone = message.to.replace(/\D/g, '');
      if (!formattedPhone.startsWith('61') && !formattedPhone.startsWith('+')) {
        // Default to Australian number if no country code
        if (formattedPhone.startsWith('0')) {
          formattedPhone = '61' + formattedPhone.substring(1);
        } else {
          formattedPhone = '61' + formattedPhone;
        }
      }

      const payload = {
        messages: [
          {
            source: 'javascript',
            from: message.from || this.fromNumber,
            body: message.body,
            to: formattedPhone,
            schedule: 0
          }
        ]
      };

      const response = await axios.post<ClickSendResponse>(
        `${this.baseUrl}/sms/send`,
        payload,
        {
          headers: {
            'Content-Type': 'application/json',
            'Authorization': this.getAuthHeader()
          }
        }
      );

      if (response.data.http_code === 200 && response.data.data?.messages?.[0]) {
        const messageData = response.data.data.messages[0];
        console.log('[ClickSendService] SMS sent successfully:', {
          messageId: messageData.message_id,
          to: formattedPhone
        });
        
        return {
          success: true,
          messageId: messageData.message_id
        };
      } else {
        console.error('[ClickSendService] Failed to send SMS:', response.data);
        return {
          success: false,
          error: response.data.response_msg || 'Failed to send SMS'
        };
      }
    } catch (error: any) {
      console.error('[ClickSendService] SMS send error:', error.response?.data || error.message);
      
      if (error.response?.status === 401) {
        return {
          success: false,
          error: 'Invalid ClickSend credentials. Please check your API key and username.'
        };
      }
      
      return {
        success: false,
        error: error.response?.data?.response_msg || error.message || 'Failed to send SMS'
      };
    }
  }

  async sendAnalysisLink(phoneNumber: string, shareUrl: string, meetingTitle: string): Promise<{ success: boolean; messageId?: string; error?: string }> {
    const message = `Hi! Your interactive analysis for "${meetingTitle}" is ready.\n\nAccess it here: ${shareUrl}\n\nThis link expires in 30 days.\n\n- APP.EVA`;
    
    return this.sendSms({
      to: phoneNumber,
      body: message
    });
  }
}

// Export singleton instance
export const clickSendService = new ClickSendSmsService();