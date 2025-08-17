/**
 * Notification service for sending shared analysis links
 * Supports multiple delivery methods: email, SMS, and webhook notifications
 */

import { emailService } from "./emailService";
import { smsService } from "./smsService";

interface NotificationResult {
  success: boolean;
  message: string;
  deliveryMethod: string;
  timestamp: Date;
}

interface ShareLinkNotification {
  recipientEmail: string;
  recipientName: string;
  recipientPhone?: string;
  shareUrl: string;
  meetingTitle: string;
  opportunityId?: string;
  deliveryMethods?: Array<'email' | 'sms' | 'webhook'>;
}

export class NotificationService {
  /**
   * Send shared analysis link notification to client
   */
  static async sendShareLinkNotification(notification: ShareLinkNotification): Promise<NotificationResult[]> {
    const results: NotificationResult[] = [];
    const deliveryMethods = notification.deliveryMethods || ['email'];

    
    

    for (const method of deliveryMethods) {
      try {
        let result: NotificationResult;

        switch (method) {
          case 'email':
            result = await this.sendEmailNotification(notification);
            break;
          case 'sms':
            result = await this.sendSMSNotification(notification);
            break;
          case 'webhook':
            result = await this.sendWebhookNotification(notification);
            break;
          default:
            result = {
              success: false,
              message: `Unknown delivery method: ${method}`,
              deliveryMethod: method,
              timestamp: new Date()
            };
        }

        results.push(result);
        

      } catch (error) {
        const errorResult: NotificationResult = {
          success: false,
          message: error instanceof Error ? error.message : 'Unknown error',
          deliveryMethod: method,
          timestamp: new Date()
        };
        results.push(errorResult);
        
      }
    }

    return results;
  }

  /**
   * Send email notification with share link
   */
  private static async sendEmailNotification(notification: ShareLinkNotification): Promise<NotificationResult> {
    try {
      const emailContent = this.generateEmailContent(notification);
      
      // Use the actual email service to send
      const sent = await emailService.sendEmail({
        to: notification.recipientEmail,
        toName: notification.recipientName,
        subject: emailContent.subject,
        html: `<!DOCTYPE html>
<html>
<head>
  <style>
    body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
    .container { max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; }
    .content { padding: 30px; background: #f9f9f9; }
    .button { display: inline-block; padding: 15px 30px; background: #667eea; color: white; text-decoration: none; border-radius: 5px; margin: 20px 0; }
    .footer { padding: 20px; text-align: center; color: #666; font-size: 12px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Your Analysis is Ready!</h1>
    </div>
    <div class="content">
      ${emailContent.body.replace(/\n/g, '<br>')}
    </div>
    <div class="footer">
      © 2025 AI Business Insights | Powered by TradieVA
    </div>
  </div>
</body>
</html>`,
        text: emailContent.body,
        category: 'shared_analysis'
      });
      
      if (sent) {
        console.log(`[NotificationService] Email sent successfully to ${notification.recipientEmail}`);
        return {
          success: true,
          message: `Email sent to ${notification.recipientEmail}`,
          deliveryMethod: 'email',
          timestamp: new Date()
        };
      } else {
        console.error(`[NotificationService] Failed to send email to ${notification.recipientEmail}`);
        return {
          success: false,
          message: `Failed to send email to ${notification.recipientEmail}`,
          deliveryMethod: 'email',
          timestamp: new Date()
        };
      }
    } catch (error) {
      console.error('[NotificationService] Email error:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'Email sending failed',
        deliveryMethod: 'email',
        timestamp: new Date()
      };
    }
  }

  /**
   * Send SMS notification with share link
   */
  private static async sendSMSNotification(notification: ShareLinkNotification): Promise<NotificationResult> {
    if (!notification.recipientPhone) {
      return {
        success: false,
        message: 'No phone number provided for SMS',
        deliveryMethod: 'sms',
        timestamp: new Date()
      };
    }

    try {
      // Validate phone number before sending
      if (!smsService.isValidPhoneNumber(notification.recipientPhone)) {
        return {
          success: false,
          message: `Invalid phone number format: ${notification.recipientPhone}`,
          deliveryMethod: 'sms',
          timestamp: new Date()
        };
      }

      // Use the actual SMS service to send
      const result = await smsService.sendSharedAnalysisLink(
        notification.recipientPhone,
        notification.shareUrl,
        notification.recipientName
      );
      
      if (result.success) {
        console.log(`[NotificationService] SMS sent successfully to ${notification.recipientPhone}`);
        return {
          success: true,
          message: `SMS sent to ${notification.recipientPhone} (Message ID: ${result.messageId})`,
          deliveryMethod: 'sms',
          timestamp: new Date()
        };
      } else {
        console.error(`[NotificationService] Failed to send SMS: ${result.error}`);
        return {
          success: false,
          message: result.error || `Failed to send SMS to ${notification.recipientPhone}`,
          deliveryMethod: 'sms',
          timestamp: new Date()
        };
      }
    } catch (error) {
      console.error('[NotificationService] SMS error:', error);
      return {
        success: false,
        message: error instanceof Error ? error.message : 'SMS sending failed',
        deliveryMethod: 'sms',
        timestamp: new Date()
      };
    }
  }

  /**
   * Send webhook notification to external systems
   */
  private static async sendWebhookNotification(notification: ShareLinkNotification): Promise<NotificationResult> {
    // In a production environment, this would send to:
    // - CRM webhook endpoints
    // - Slack notifications
    // - Custom integration endpoints

    const webhookPayload = {
      type: 'share_link_generated',
      opportunity_id: notification.opportunityId,
      recipient: {
        email: notification.recipientEmail,
        name: notification.recipientName
      },
      meeting: {
        title: notification.meetingTitle
      },
      share_url: notification.shareUrl,
      timestamp: new Date().toISOString()
    };

    
    
    // TODO: Send to configured webhook endpoints
    return {
      success: true,
      message: `Webhook payload prepared (Integration pending)`,
      deliveryMethod: 'webhook',
      timestamp: new Date()
    };
  }

  /**
   * Generate email content for share link notification
   */
  private static generateEmailContent(notification: ShareLinkNotification): { subject: string; body: string } {
    const subject = `Your Analysis is Ready - ${notification.meetingTitle}`;
    
    const body = `
Hi ${notification.recipientName},

Great news! Your personalized business analysis from our recent meeting "${notification.meetingTitle}" is now ready for review.

🎯 Your Analysis Includes:
• Personal profile insights
• Business intelligence overview
• Operational recommendations
• Strategic objectives

Click here to view your analysis:
${notification.shareUrl}

This secure link is personalized for you and will expire in 30 days.

If you have any questions about your analysis, please don't hesitate to reach out.

Best regards,
The TradieVA Team

---
This analysis was generated using advanced AI technology to provide actionable insights for your business growth.
    `.trim();

    return { subject, body };
  }

  /**
   * Generate SMS content for share link notification
   */
  private static generateSMSContent(notification: ShareLinkNotification): string {
    return `Hi ${notification.recipientName}! Your business analysis from "${notification.meetingTitle}" is ready. View it here: ${notification.shareUrl} (Expires in 30 days)`;
  }

  /**
   * Test notification delivery (for development/testing)
   */
  static async testNotification(email: string, name: string): Promise<NotificationResult[]> {
    const testNotification: ShareLinkNotification = {
      recipientEmail: email,
      recipientName: name,
      shareUrl: 'https://example.com/share/test-token-12345',
      meetingTitle: 'Strategy Session - Test',
      opportunityId: 'test-opportunity-123',
      deliveryMethods: ['email', 'webhook']
    };

    return await this.sendShareLinkNotification(testNotification);
  }
}

export default NotificationService;