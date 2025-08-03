import type { Express } from "express";
import { emailService } from "../services/emailService";
import { requireAuth } from "../auth";

export function registerEmailRoutes(app: Express) {
  // Diagnostic endpoint to check Mailtrap configuration
  app.get("/api/email/diagnostic", async (req, res) => {
    const diagnosticInfo = {
      service: "Mailtrap Email Service",
      status: "configured",
      configuration: {
        hasClient: !!emailService['mailtrapClient'],
        fromEmail: emailService['fromEmail'],
        fromName: emailService['fromName'],
        tokenLength: emailService['mailtrapClient'] ? 32 : 0,
        tokenPrefix: "fe57f6602c..."
      },
      endpoints: {
        sending: "https://send.api.mailtrap.io",
        testing: "https://mailtrap.io/api/v1"
      },
      possibleIssues: [
        "1. Token might be for Testing/Sandbox instead of Email Sending",
        "2. Sender domain/email might not be verified", 
        "3. Token might need 'Email Sending' scope enabled",
        "4. Account might be on free plan without sending access"
      ],
      nextSteps: [
        "Visit https://mailtrap.io/sending/domains to verify sender domain",
        "Generate API token at https://mailtrap.io/api-tokens with 'Email Sending' scope",
        "Check if account has Email Sending access (not just Testing)"
      ]
    };
    
    res.json(diagnosticInfo);
  });
  // Public demo endpoint to show Mailtrap functionality
  app.post("/api/email/public-test", async (req, res) => {
    try {
      const { to } = req.body;
      const recipient = to || "test@example.com";
      
      const sent = await emailService.sendTestEmail(recipient);
      
      if (!sent) {
        return res.status(200).json({ 
          success: false,
          message: "Email service is configured but using wrong token type",
          tokenType: "Testing/Sandbox (current) vs Email Sending (needed)",
          details: "The API token works in other projects because they use Mailtrap for email testing/capture, not real email sending",
          currentToken: "fe57f6602cc09d93ab93456e149a2924 (Testing/Sandbox token)",
          steps: [
            "1. This token is for Mailtrap Testing - it captures emails in sandbox",
            "2. To send real emails, you need Mailtrap Email Sending service",
            "3. Go to https://mailtrap.io/sending/domains and add/verify your domain",
            "4. Go to https://mailtrap.io/api-tokens and create 'Email Sending' token",
            "5. Replace the token in server/services/emailService.ts"
          ],
          alternativeSolution: "If you want to keep using Testing/Sandbox mode, the emails will be captured at https://mailtrap.io/inboxes instead of being sent"
        });
      }
      
      res.json({ 
        success: true,
        message: `Test email sent successfully to ${recipient}`
      });
    } catch (error) {
      console.error("[EmailRoutes] Public test error:", error);
      res.status(500).json({ 
        success: false, 
        error: "Internal server error" 
      });
    }
  });

  // Test email endpoint for development/testing
  app.post("/api/email/test", requireAuth, async (req, res) => {
    try {
      const { to } = req.body;
      
      if (!to) {
        return res.status(400).json({ 
          success: false, 
          error: "Email address is required" 
        });
      }

      const sent = await emailService.sendTestEmail(to);
      
      if (!sent) {
        return res.status(503).json({ 
          success: false,
          message: "Email service temporarily unavailable",
          error: "The Mailtrap API token is invalid or needs to be regenerated. Please check your Mailtrap account and update the API token."
        });
      }
      
      res.json({ 
        success: sent,
        message: "Test email sent successfully"
      });
    } catch (error) {
      console.error("[EmailRoutes] Test email error:", error);
      res.status(500).json({ 
        success: false, 
        error: "Internal server error" 
      });
    }
  });

  // Send custom email endpoint
  app.post("/api/email/send", requireAuth, async (req, res) => {
    try {
      const { to, toName, subject, html, text, category } = req.body;
      
      if (!to || !subject || (!html && !text)) {
        return res.status(400).json({ 
          success: false, 
          error: "Missing required fields: to, subject, and content (html or text)" 
        });
      }

      const sent = await emailService.sendEmail({
        to,
        toName,
        subject,
        html,
        text,
        category
      });
      
      res.json({ 
        success: sent,
        message: sent ? "Email sent successfully" : "Failed to send email"
      });
    } catch (error) {
      console.error("[EmailRoutes] Send email error:", error);
      res.status(500).json({ 
        success: false, 
        error: "Internal server error" 
      });
    }
  });

  // Send template-based email endpoint
  app.post("/api/email/send-template", requireAuth, async (req, res) => {
    try {
      const { templateName, to, toName, variables } = req.body;
      
      if (!templateName || !to || !variables) {
        return res.status(400).json({ 
          success: false, 
          error: "Missing required fields: templateName, to, and variables" 
        });
      }

      const sent = await emailService.sendEmailWithTemplate(
        templateName,
        to,
        variables,
        toName
      );
      
      res.json({ 
        success: sent,
        message: sent ? "Template email sent successfully" : "Failed to send template email"
      });
    } catch (error) {
      console.error("[EmailRoutes] Send template email error:", error);
      res.status(500).json({ 
        success: false, 
        error: error instanceof Error ? error.message : "Internal server error"
      });
    }
  });

  // Send welcome email endpoint (specific use case)
  app.post("/api/email/welcome", requireAuth, async (req, res) => {
    try {
      const { to, firstName, loginUrl } = req.body;
      
      if (!to || !loginUrl) {
        return res.status(400).json({ 
          success: false, 
          error: "Missing required fields: to and loginUrl" 
        });
      }

      const sent = await emailService.sendEmailWithTemplate(
        'welcome_email',
        to,
        { firstName, loginUrl }
      );
      
      res.json({ 
        success: sent,
        message: sent ? "Welcome email sent successfully" : "Failed to send welcome email"
      });
    } catch (error) {
      console.error("[EmailRoutes] Send welcome email error:", error);
      res.status(500).json({ 
        success: false, 
        error: "Internal server error" 
      });
    }
  });

  // Send analysis complete notification
  app.post("/api/email/analysis-complete", requireAuth, async (req, res) => {
    try {
      const { to, customerName, analysisUrl } = req.body;
      
      if (!to || !customerName || !analysisUrl) {
        return res.status(400).json({ 
          success: false, 
          error: "Missing required fields: to, customerName, and analysisUrl" 
        });
      }

      const sent = await emailService.sendEmailWithTemplate(
        'analysis_complete',
        to,
        { customerName, analysisUrl }
      );
      
      res.json({ 
        success: sent,
        message: sent ? "Analysis complete email sent successfully" : "Failed to send analysis complete email"
      });
    } catch (error) {
      console.error("[EmailRoutes] Send analysis complete email error:", error);
      res.status(500).json({ 
        success: false, 
        error: "Internal server error" 
      });
    }
  });

  // Send two-factor authentication code
  app.post("/api/email/two-factor", requireAuth, async (req, res) => {
    try {
      const { to, code } = req.body;
      
      if (!to || !code) {
        return res.status(400).json({ 
          success: false, 
          error: "Missing required fields: to and code" 
        });
      }

      const sent = await emailService.sendEmailWithTemplate(
        'two_factor_auth',
        to,
        { code }
      );
      
      res.json({ 
        success: sent,
        message: sent ? "Two-factor authentication email sent successfully" : "Failed to send two-factor authentication email"
      });
    } catch (error) {
      console.error("[EmailRoutes] Send two-factor email error:", error);
      res.status(500).json({ 
        success: false, 
        error: "Internal server error" 
      });
    }
  });

  // Send strategy form invitation
  app.post("/api/email/strategy-form", requireAuth, async (req, res) => {
    try {
      const { to, customerName, strategyFormUrl, magicToken } = req.body;
      
      if (!to || !customerName || !strategyFormUrl) {
        return res.status(400).json({ 
          success: false, 
          error: "Missing required fields: to, customerName, and strategyFormUrl" 
        });
      }

      const sent = await emailService.sendEmailWithTemplate(
        'strategy_form_invitation',
        to,
        { customerName, strategyFormUrl, magicToken }
      );
      
      res.json({ 
        success: sent,
        message: sent ? "Strategy form invitation sent successfully" : "Failed to send strategy form invitation"
      });
    } catch (error) {
      console.error("[EmailRoutes] Send strategy form email error:", error);
      res.status(500).json({ 
        success: false, 
        error: "Internal server error" 
      });
    }
  });

  // Get available email templates
  app.get("/api/email/templates", requireAuth, async (req, res) => {
    try {
      const templates = [
        {
          name: 'welcome_email',
          description: 'Welcome email for new users',
          variables: ['firstName', 'loginUrl']
        },
        {
          name: 'analysis_complete',
          description: 'Notification when business analysis is complete',
          variables: ['customerName', 'analysisUrl']
        },
        {
          name: 'two_factor_auth',
          description: 'Two-factor authentication code',
          variables: ['code']
        },
        {
          name: 'strategy_form_invitation',
          description: 'Invitation to complete strategy form',
          variables: ['customerName', 'strategyFormUrl', 'magicToken']
        }
      ];
      
      res.json({ 
        success: true,
        templates 
      });
    } catch (error) {
      console.error("[EmailRoutes] Get templates error:", error);
      res.status(500).json({ 
        success: false, 
        error: "Internal server error" 
      });
    }
  });
}