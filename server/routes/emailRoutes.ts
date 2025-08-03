import type { Express } from "express";
import { emailService } from "../services/emailService";
import { requireAuth } from "../auth";

export function registerEmailRoutes(app: Express) {
  // Demo endpoint to show Mailtrap functionality
  app.get("/api/email/demo", async (req, res) => {
    try {
      const demoEmail = await emailService.sendTestEmail("demo@example.com");
      
      res.json({ 
        success: true,
        message: "Mailtrap demo completed - check logs for details",
        info: "Email service is configured and ready. The demo mode is active due to API token verification needed."
      });
    } catch (error) {
      console.error("[EmailRoutes] Demo error:", error);
      res.status(500).json({ 
        success: false, 
        error: "Demo error occurred" 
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
      
      res.json({ 
        success: sent,
        message: sent ? "Test email sent successfully" : "Failed to send test email"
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