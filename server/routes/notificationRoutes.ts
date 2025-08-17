import type { Express } from "express";
import { smsService } from "../services/smsService";
import { emailService } from "../services/emailService";
import { NotificationService } from "../services/notificationService";
import { requireAuth } from "../auth";

export function registerNotificationRoutes(app: Express) {
  // Test SMS service configuration
  app.get("/api/notifications/sms/status", requireAuth, async (req, res) => {
    try {
      const status = smsService.getServiceStatus();
      res.json({
        success: true,
        service: "SMS (Twilio)",
        ...status,
        requiredEnvVars: {
          TWILIO_ACCOUNT_SID: !!process.env.TWILIO_ACCOUNT_SID,
          TWILIO_AUTH_TOKEN: !!process.env.TWILIO_AUTH_TOKEN,
          TWILIO_PHONE_NUMBER: !!process.env.TWILIO_PHONE_NUMBER
        }
      });
    } catch (error) {
      console.error("[NotificationRoutes] SMS status error:", error);
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : "Failed to get SMS status"
      });
    }
  });

  // Test email service configuration
  app.get("/api/notifications/email/status", requireAuth, async (req, res) => {
    try {
      const hasMailtrap = !!process.env.MAILTRAP_API_TOKEN;
      res.json({
        success: true,
        service: "Email (Mailtrap)",
        configured: hasMailtrap,
        fromEmail: "hello@effortlessva.ai",
        fromName: "EffortlessVA",
        requiredEnvVars: {
          MAILTRAP_API_TOKEN: hasMailtrap
        }
      });
    } catch (error) {
      console.error("[NotificationRoutes] Email status error:", error);
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : "Failed to get email status"
      });
    }
  });

  // Send test SMS
  app.post("/api/notifications/sms/test", requireAuth, async (req, res) => {
    try {
      const { phoneNumber, message } = req.body;
      
      if (!phoneNumber) {
        return res.status(400).json({
          success: false,
          error: "Phone number is required"
        });
      }

      // Validate phone number
      if (!smsService.isValidPhoneNumber(phoneNumber)) {
        return res.status(400).json({
          success: false,
          error: "Invalid phone number format. Please use format: +1234567890 or 1234567890"
        });
      }

      const testMessage = message || "Test message from TradieVA's EffortlessVA Platform. Your SMS notifications are working correctly!";
      
      const result = await smsService.sendNotification(phoneNumber, testMessage);
      
      res.json({
        success: result.success,
        message: result.success 
          ? `SMS sent successfully to ${phoneNumber}` 
          : `Failed to send SMS: ${result.error}`,
        messageId: result.messageId,
        status: result.status
      });
    } catch (error) {
      console.error("[NotificationRoutes] Test SMS error:", error);
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : "Failed to send test SMS"
      });
    }
  });

  // Send test email
  app.post("/api/notifications/email/test", requireAuth, async (req, res) => {
    try {
      const { email, subject, message, content } = req.body;
      
      if (!email) {
        return res.status(400).json({
          success: false,
          error: "Email address is required"
        });
      }

      const testSubject = subject || "Test Email from TradieVA's EffortlessVA Platform";
      const testMessage = message || content || "Your email notifications are working correctly! This is a test message from TradieVA's EffortlessVA Platform.";
      
      // Helper function to convert URLs in text to clickable links
      const makeUrlsClickable = (text: string) => {
        const urlRegex = /(https?:\/\/[^\s]+)/g;
        return text.replace(urlRegex, '<a href="$1" style="color: #667eea; text-decoration: underline;">$1</a>');
      };
      
      const sent = await emailService.sendEmail({
        to: email,
        subject: testSubject,
        text: testMessage,
        html: `
          <div style="font-family: Arial, sans-serif; padding: 20px;">
            <h2>${testSubject}</h2>
            <div>${testMessage.split('\n').map(line => `<p>${makeUrlsClickable(line)}</p>`).join('')}</div>
            <hr />
            <p style="color: #666; font-size: 12px;">
              This is an automated test email from TradieVA's EffortlessVA Platform.
            </p>
          </div>
        `,
        category: 'test'
      });
      
      res.json({
        success: sent,
        message: sent 
          ? `Test email sent successfully to ${email}` 
          : `Failed to send email to ${email}. Check server logs for details.`
      });
    } catch (error) {
      console.error("[NotificationRoutes] Test email error:", error);
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : "Failed to send test email"
      });
    }
  });

  // Send shared analysis link notification
  app.post("/api/notifications/share-link", requireAuth, async (req, res) => {
    try {
      const { 
        recipientEmail, 
        recipientPhone, 
        recipientName, 
        shareToken, 
        meetingTitle,
        deliveryMethods 
      } = req.body;
      
      if (!recipientEmail && !recipientPhone) {
        return res.status(400).json({
          success: false,
          error: "At least one contact method (email or phone) is required"
        });
      }

      if (!shareToken) {
        return res.status(400).json({
          success: false,
          error: "Share token is required"
        });
      }

      const appUrl = process.env.FRONTEND_URL || `https://${req.get('host')}`;
      const shareUrl = `${appUrl}/share/${shareToken}`;
      
      const results = await NotificationService.sendShareLinkNotification({
        recipientEmail: recipientEmail || '',
        recipientName: recipientName || 'Valued Client',
        recipientPhone,
        shareUrl,
        meetingTitle: meetingTitle || 'Your Analysis',
        deliveryMethods: deliveryMethods || (recipientPhone ? ['email', 'sms'] : ['email'])
      });
      
      res.json({
        success: results.some(r => r.success),
        results,
        shareUrl
      });
    } catch (error) {
      console.error("[NotificationRoutes] Share link notification error:", error);
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : "Failed to send notification"
      });
    }
  });

  // Validate phone number
  app.post("/api/notifications/validate-phone", async (req, res) => {
    try {
      const { phoneNumber } = req.body;
      
      if (!phoneNumber) {
        return res.status(400).json({
          success: false,
          error: "Phone number is required"
        });
      }

      const isValid = smsService.isValidPhoneNumber(phoneNumber);
      
      res.json({
        success: true,
        valid: isValid,
        message: isValid 
          ? "Phone number format is valid" 
          : "Invalid phone number format. Please use format: +1234567890 or 1234567890"
      });
    } catch (error) {
      console.error("[NotificationRoutes] Validate phone error:", error);
      res.status(500).json({
        success: false,
        error: error instanceof Error ? error.message : "Failed to validate phone number"
      });
    }
  });

  console.log("[NotificationRoutes] Notification routes registered successfully");
}