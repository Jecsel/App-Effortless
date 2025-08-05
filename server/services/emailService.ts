import { MailtrapClient } from "mailtrap";
import { createTransport } from "nodemailer";
import type { Transporter } from "nodemailer";
import axios from "axios";

export interface EmailParams {
  to: string;
  toName?: string;
  subject: string;
  text?: string;
  html?: string;
  category?: string;
}

export interface EmailTemplate {
  subject: string;
  html: string;
  text?: string;
}

export class EmailService {
  private mailtrapClient?: MailtrapClient;
  private smtpTransporter?: Transporter;
  private fromEmail: string;
  private fromName: string;
  private emailMode: 'testing' | 'production' = 'testing';

  constructor() {
    // Email configuration
    this.emailMode = 'production'; // Using Mailtrap Email Sending API for real emails
    
    // Mailtrap credentials from environment variables
    const MAILTRAP_API_TOKEN = process.env.MAILTRAP_API_TOKEN;
    console.log('[EmailService] Using API token:', MAILTRAP_API_TOKEN ? `${MAILTRAP_API_TOKEN.substring(0, 8)}...` : 'none');
    const TEST_INBOX_ID = parseInt(process.env.MAILTRAP_INBOX_ID || '3859393');
    const ACCOUNT_ID = parseInt(process.env.MAILTRAP_ACCOUNT_ID || '2166258');
    
    // SMTP credentials for testing mode from environment
    const SMTP_USERNAME = process.env.MAILTRAP_SMTP_USERNAME;
    const SMTP_PASSWORD = process.env.MAILTRAP_SMTP_PASSWORD;
    
    // Email settings
    this.fromEmail = "hello@effortlessva.ai"; // Your verified sender domain
    this.fromName = "AI Business Insights";

    // Initialize based on mode
    if (this.emailMode === 'testing') {
      // Testing mode - Mailtrap Sandbox
      if (MAILTRAP_API_TOKEN) {
        this.mailtrapClient = new MailtrapClient({
          token: MAILTRAP_API_TOKEN,
          testInboxId: TEST_INBOX_ID,
          accountId: ACCOUNT_ID
        });
        
        this.smtpTransporter = createTransport({
          host: "sandbox.smtp.mailtrap.io",
          port: 2525,
          auth: {
            user: SMTP_USERNAME,
            pass: SMTP_PASSWORD
          }
        });
        
        console.log('[EmailService] Mailtrap Testing/Sandbox initialized');
        console.log('[EmailService] Mode: Testing/Sandbox (emails will be captured, not sent)');
        console.log('[EmailService] View captured emails at: https://mailtrap.io/inboxes');
      }
    } else {
      // Production mode - Mailtrap Email Sending API
      if (MAILTRAP_API_TOKEN) {
        this.mailtrapClient = new MailtrapClient({
          token: MAILTRAP_API_TOKEN
        });
        
        console.log('[EmailService] Mailtrap Email Sending API initialized');
        console.log('[EmailService] Mode: Production (emails will be sent to real addresses)');
        console.log('[EmailService] From:', this.fromEmail);
        console.log('[EmailService] Note: Make sure sender domain is verified in Mailtrap');
      } else {
        console.warn('[EmailService] Mailtrap API token not configured');
        console.warn('[EmailService] Cannot send emails without API token');
      }
    }
  }

  private isMailtrapConfigured(): boolean {
    return !!this.mailtrapClient;
  }

  private async sendViaMailtrapProduction(params: EmailParams): Promise<boolean> {
    try {
      console.log(`[EmailService] Sending real email via Mailtrap Email API: ${params.to}`);
      
      if (!this.mailtrapClient) {
        console.error('[EmailService] Mailtrap client not initialized');
        return false;
      }
      
      const response = await this.mailtrapClient.send({
        from: {
          email: this.fromEmail,
          name: this.fromName
        },
        to: [{
          email: params.to,
          name: params.toName || params.to
        }],
        subject: params.subject,
        text: params.text || this.stripHtml(params.html || ''),
        html: params.html || this.textToHtml(params.text || ''),
        category: params.category || 'default'
      });
      
      console.log(`[EmailService] Email sent successfully to ${params.to}!`);
      console.log(`[EmailService] Response:`, response);
      return true;
    } catch (error: any) {
      console.error('[EmailService] Mailtrap Email API error:', error.message);
      
      if (error.response?.data) {
        console.error('[EmailService] Error details:', error.response.data);
      }
      
      return false;
    }
  }

  private async sendViaMailtrapTesting(params: EmailParams): Promise<boolean> {
    try {
      console.log(`[EmailService] Sending email via Mailtrap SMTP (Testing): ${params.to}`);
      
      // Use SMTP transport for Mailtrap Testing/Sandbox
      if (!this.smtpTransporter) {
        console.error('[EmailService] SMTP transporter not initialized');
        return false;
      }
      
      const mailOptions = {
        from: `"${this.fromName}" <${this.fromEmail}>`,
        to: params.to,
        subject: params.subject,
        text: params.text || this.stripHtml(params.html || ''),
        html: params.html || this.textToHtml(params.text || '')
      };
      
      const info = await this.smtpTransporter.sendMail(mailOptions);
      
      console.log(`[EmailService] Email sent successfully via Mailtrap SMTP!`);
      console.log(`[EmailService] Message ID:`, info.messageId);
      console.log(`[EmailService] View your test emails at: https://mailtrap.io/inboxes`);
      return true;
    } catch (error: any) {
      console.error('[EmailService] Mailtrap SMTP error:', error.message);
      return false;
    }
  }

  public async sendEmail(params: EmailParams): Promise<boolean> {
    console.log(`[EmailService] Attempting to send email to: ${params.to}`);
    console.log(`[EmailService] Mode: ${this.emailMode}`);
    
    if (this.emailMode === 'production') {
      // Send real email via Mailtrap Email Sending API
      const sent = await this.sendViaMailtrapProduction(params);
      if (sent) {
        console.log(`[EmailService] Email sent successfully via Mailtrap Email API`);
        return true;
      }
    } else {
      // Send to Mailtrap sandbox
      const sent = await this.sendViaMailtrapTesting(params);
      if (sent) {
        console.log(`[EmailService] Email sent successfully via Mailtrap Testing`);
        return true;
      }
    }

    console.error(`[EmailService] All email providers failed for: ${params.to}`);
    return false;
  }

  public async sendEmailWithTemplate(
    templateName: string,
    to: string,
    variables: Record<string, any>,
    toName?: string
  ): Promise<boolean> {
    const template = this.getEmailTemplate(templateName, variables);
    
    return this.sendEmail({
      to,
      toName,
      subject: template.subject,
      html: template.html,
      text: template.text,
      category: templateName
    });
  }

  private getEmailTemplate(templateName: string, variables: Record<string, any>): EmailTemplate {
    switch (templateName) {
      case 'welcome_email':
        return this.getWelcomeEmailTemplate(variables);
      case 'analysis_complete':
        return this.getAnalysisCompleteTemplate(variables);
      case 'two_factor_auth':
        return this.getTwoFactorAuthTemplate(variables);
      case 'strategy_form_invitation':
        return this.getStrategyFormInvitationTemplate(variables);
      default:
        throw new Error(`Unknown email template: ${templateName}`);
    }
  }

  private getWelcomeEmailTemplate(variables: Record<string, any>): EmailTemplate {
    const { firstName, loginUrl } = variables;
    
    return {
      subject: 'Welcome to AI Business Insights Platform',
      html: this.generateEmailHtml({
        title: 'Welcome to AI Business Insights!',
        content: `
          <p>Hi ${firstName || 'there'},</p>
          <p>Welcome to our AI-powered business intelligence platform! We're excited to help you transform your professional communication through intelligent workflow management.</p>
          <p>Your account has been successfully created. Click the button below to get started:</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${loginUrl}" class="button">Get Started</a>
          </div>
          <p>If you have any questions, feel free to reach out to our support team.</p>
          <p>Best regards,<br>The AI Business Insights Team</p>
        `
      }),
      text: `Welcome to AI Business Insights Platform!\n\nHi ${firstName || 'there'},\n\nWelcome to our AI-powered business intelligence platform! Your account has been successfully created.\n\nGet started: ${loginUrl}\n\nBest regards,\nThe AI Business Insights Team`
    };
  }

  private getAnalysisCompleteTemplate(variables: Record<string, any>): EmailTemplate {
    const { customerName, analysisUrl } = variables;
    
    return {
      subject: 'Your Business Analysis is Complete',
      html: this.generateEmailHtml({
        title: 'Analysis Complete!',
        content: `
          <p>Hi ${customerName},</p>
          <p>Great news! Your business analysis has been completed and is ready for review.</p>
          <p>Our AI has analyzed your meeting recordings and generated comprehensive insights including:</p>
          <ul>
            <li>Personal profile and communication style</li>
            <li>Business overview and market position</li>
            <li>Operational insights and opportunities</li>
            <li>Strategic recommendations</li>
          </ul>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${analysisUrl}" class="button">View Your Analysis</a>
          </div>
          <p>This link will be active for 30 days.</p>
          <p>Best regards,<br>The AI Business Insights Team</p>
        `
      }),
      text: `Your Business Analysis is Complete\n\nHi ${customerName},\n\nGreat news! Your business analysis has been completed and is ready for review.\n\nView your analysis: ${analysisUrl}\n\nThis link will be active for 30 days.\n\nBest regards,\nThe AI Business Insights Team`
    };
  }

  private getTwoFactorAuthTemplate(variables: Record<string, any>): EmailTemplate {
    const { code, expiryMinutes } = variables;
    
    return {
      subject: 'Your Two-Factor Authentication Code',
      html: this.generateEmailHtml({
        title: 'Two-Factor Authentication',
        content: `
          <p>Your verification code is:</p>
          <div style="text-align: center; margin: 30px 0;">
            <h1 style="font-size: 36px; letter-spacing: 5px; color: #333;">${code}</h1>
          </div>
          <p>This code will expire in ${expiryMinutes} minutes.</p>
          <p>If you didn't request this code, please ignore this email.</p>
          <p>Best regards,<br>The AI Business Insights Team</p>
        `
      }),
      text: `Your Two-Factor Authentication Code\n\nYour verification code is: ${code}\n\nThis code will expire in ${expiryMinutes} minutes.\n\nIf you didn't request this code, please ignore this email.\n\nBest regards,\nThe AI Business Insights Team`
    };
  }

  private getStrategyFormInvitationTemplate(variables: Record<string, any>): EmailTemplate {
    const { recipientName, formUrl, senderName } = variables;
    
    return {
      subject: 'Invitation to Complete Strategy Analysis Form',
      html: this.generateEmailHtml({
        title: 'You\'re Invited!',
        content: `
          <p>Hi ${recipientName},</p>
          <p>${senderName} has invited you to complete a comprehensive strategy analysis form.</p>
          <p>This form will help us understand your business better and provide tailored insights.</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${formUrl}" class="button">Complete the Form</a>
          </div>
          <p>The form should take approximately 15-20 minutes to complete.</p>
          <p>Best regards,<br>The AI Business Insights Team</p>
        `
      }),
      text: `Invitation to Complete Strategy Analysis Form\n\nHi ${recipientName},\n\n${senderName} has invited you to complete a comprehensive strategy analysis form.\n\nComplete the form: ${formUrl}\n\nThe form should take approximately 15-20 minutes to complete.\n\nBest regards,\nThe AI Business Insights Team`
    };
  }

  private generateEmailHtml(params: { title: string; content: string }): string {
    return `
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1.0">
          <title>${params.title}</title>
          <style>
            body {
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
              line-height: 1.6;
              color: #333;
              background-color: #f4f4f4;
              margin: 0;
              padding: 0;
            }
            .container {
              max-width: 600px;
              margin: 0 auto;
              padding: 20px;
            }
            .card {
              background-color: white;
              border-radius: 8px;
              box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
              padding: 40px;
            }
            h1 {
              color: #333;
              margin-bottom: 24px;
              font-size: 24px;
              font-weight: 600;
            }
            p {
              margin: 16px 0;
            }
            ul {
              margin: 16px 0;
              padding-left: 24px;
            }
            .button {
              display: inline-block;
              padding: 12px 24px;
              background-color: #4F46E5;
              color: white !important;
              text-decoration: none;
              border-radius: 6px;
              font-weight: 500;
              margin: 16px 0;
            }
            .button:hover {
              background-color: #4338CA;
            }
            .footer {
              text-align: center;
              margin-top: 32px;
              padding-top: 32px;
              border-top: 1px solid #e5e5e5;
              color: #666;
              font-size: 14px;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="card">
              <h1>${params.title}</h1>
              ${params.content}
              <div class="footer">
                <p>© 2025 AI Business Insights Platform. All rights reserved.</p>
              </div>
            </div>
          </div>
        </body>
      </html>
    `;
  }

  private stripHtml(html: string): string {
    return html.replace(/<[^>]*>/g, '');
  }

  private textToHtml(text: string): string {
    return text
      .split('\n')
      .map(line => `<p>${line}</p>`)
      .join('\n');
  }

  public async sendTestEmail(to: string): Promise<boolean> {
    return this.sendEmailWithTemplate(
      'welcome_email',
      to,
      {
        firstName: to.split('@')[0],
        loginUrl: `${process.env.BASE_URL || 'http://localhost:5000'}/login`
      }
    );
  }

  public getAvailableTemplates() {
    return [
      {
        name: 'welcome_email',
        displayName: 'Welcome Email',
        description: 'Sent when a new user signs up',
        variables: ['firstName', 'loginUrl']
      },
      {
        name: 'analysis_complete',
        displayName: 'Analysis Complete',
        description: 'Sent when AI analysis is complete',
        variables: ['customerName', 'analysisUrl']
      },
      {
        name: 'two_factor_auth',
        displayName: 'Two-Factor Authentication',
        description: 'Sent for 2FA verification',
        variables: ['code', 'expiryMinutes']
      },
      {
        name: 'strategy_form_invitation',
        displayName: 'Strategy Form Invitation',
        description: 'Invite someone to complete a strategy form',
        variables: ['recipientName', 'formUrl', 'senderName']
      }
    ];
  }
}

export const emailService = new EmailService();