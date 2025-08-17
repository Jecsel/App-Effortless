import twilio from 'twilio';
import type { Twilio } from 'twilio';
import type { MessageInstance } from 'twilio/lib/rest/api/v2010/account/message';

export interface SMSParams {
  to: string;
  body: string;
  from?: string;
}

export interface SMSResult {
  success: boolean;
  messageId?: string;
  error?: string;
  status?: string;
}

export class SMSService {
  private twilioClient?: Twilio;
  private fromPhoneNumber?: string;
  private isConfigured: boolean = false;

  constructor() {
    this.initialize();
  }

  private initialize(): void {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    this.fromPhoneNumber = process.env.TWILIO_PHONE_NUMBER;

    if (accountSid && authToken && this.fromPhoneNumber) {
      try {
        this.twilioClient = twilio(accountSid, authToken);
        this.isConfigured = true;
        console.log('[SMSService] Twilio initialized successfully');
        console.log(`[SMSService] Using phone number: ${this.maskPhoneNumber(this.fromPhoneNumber)}`);
      } catch (error) {
        console.error('[SMSService] Failed to initialize Twilio:', error);
        this.isConfigured = false;
      }
    } else {
      console.warn('[SMSService] Twilio credentials not configured');
      console.warn('[SMSService] Please set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_PHONE_NUMBER');
      this.isConfigured = false;
    }
  }

  private maskPhoneNumber(phoneNumber: string): string {
    // Mask middle digits for security
    if (phoneNumber.length > 7) {
      return phoneNumber.slice(0, 3) + '****' + phoneNumber.slice(-4);
    }
    return '********';
  }

  private formatPhoneNumber(phoneNumber: string): string {
    // Remove all non-digit characters
    let cleaned = phoneNumber.replace(/\D/g, '');
    
    // Add US country code if not present
    if (cleaned.length === 10) {
      cleaned = '1' + cleaned;
    }
    
    // Add + prefix for international format
    if (!cleaned.startsWith('+')) {
      cleaned = '+' + cleaned;
    }
    
    return cleaned;
  }

  async sendSMS(params: SMSParams): Promise<SMSResult> {
    if (!this.isConfigured || !this.twilioClient) {
      console.warn('[SMSService] Cannot send SMS - Twilio not configured');
      return {
        success: false,
        error: 'SMS service not configured. Please set Twilio credentials.'
      };
    }

    try {
      const formattedTo = this.formatPhoneNumber(params.to);
      const fromNumber = params.from || this.fromPhoneNumber;

      console.log(`[SMSService] Sending SMS to ${this.maskPhoneNumber(formattedTo)}`);
      
      const message: MessageInstance = await this.twilioClient.messages.create({
        body: params.body,
        from: fromNumber,
        to: formattedTo
      });

      console.log(`[SMSService] SMS sent successfully: ${message.sid}`);
      
      return {
        success: true,
        messageId: message.sid,
        status: message.status
      };
    } catch (error: any) {
      console.error('[SMSService] Failed to send SMS:', error);
      
      // Extract Twilio error details
      let errorMessage = 'Failed to send SMS';
      if (error.code) {
        errorMessage = `Twilio Error ${error.code}: ${error.message || 'Unknown error'}`;
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      return {
        success: false,
        error: errorMessage
      };
    }
  }

  async sendSharedAnalysisLink(
    phoneNumber: string,
    shareLink: string,
    recipientName?: string
  ): Promise<SMSResult> {
    const greeting = recipientName ? `Hi ${recipientName},` : 'Hi,';
    
    const body = `${greeting}

Your TradieVA's EffortlessVA analysis is ready to view!

Access your personalized analysis here:
${shareLink}

This link expires in 7 days.

Reply STOP to unsubscribe.`;

    return this.sendSMS({
      to: phoneNumber,
      body
    });
  }

  async sendVerificationCode(
    phoneNumber: string,
    code: string,
    expiryMinutes: number = 10
  ): Promise<SMSResult> {
    const body = `Your verification code is: ${code}

This code expires in ${expiryMinutes} minutes.

If you didn't request this code, please ignore this message.`;

    return this.sendSMS({
      to: phoneNumber,
      body
    });
  }

  async sendNotification(
    phoneNumber: string,
    message: string
  ): Promise<SMSResult> {
    return this.sendSMS({
      to: phoneNumber,
      body: message
    });
  }

  // Check if SMS service is configured
  isServiceConfigured(): boolean {
    return this.isConfigured;
  }

  // Get service status for diagnostics
  getServiceStatus(): {
    configured: boolean;
    hasClient: boolean;
    hasPhoneNumber: boolean;
    maskedNumber?: string;
  } {
    return {
      configured: this.isConfigured,
      hasClient: !!this.twilioClient,
      hasPhoneNumber: !!this.fromPhoneNumber,
      maskedNumber: this.fromPhoneNumber ? this.maskPhoneNumber(this.fromPhoneNumber) : undefined
    };
  }

  // Validate phone number format
  isValidPhoneNumber(phoneNumber: string): boolean {
    // Basic validation for US phone numbers
    const cleaned = phoneNumber.replace(/\D/g, '');
    
    // Check for valid US number (10 or 11 digits)
    if (cleaned.length === 10 || (cleaned.length === 11 && cleaned[0] === '1')) {
      return true;
    }
    
    // Check for international format
    if (phoneNumber.startsWith('+') && cleaned.length >= 10 && cleaned.length <= 15) {
      return true;
    }
    
    return false;
  }
}

export const smsService = new SMSService();