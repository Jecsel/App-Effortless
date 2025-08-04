import { MailtrapClient } from "mailtrap";
import nodemailer from "nodemailer";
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
    this.emailMode = 'production'; // Change to 'testing' for Mailtrap sandbox
    
    // Testing mode credentials (Mailtrap Sandbox)
    const SMTP_USERNAME = "d223b508d4be2c";
    const SMTP_PASSWORD = "f97e708b0cdc7a";
    const MAILTRAP_API_TOKEN = "54dcbfafeab3aacce03990f06973c0a6";
    const TEST_INBOX_ID = 3859393;
    const ACCOUNT_ID = 2166258;
    
    // Production mode credentials (Gmail SMTP)
    // To use Gmail, you need an App Password from: https://myaccount.google.com/apppasswords
    const GMAIL_USER = "tjecsel3@gmail.com"; // Your Gmail address
    const GMAIL_APP_PASSWORD = ""; // Add your 16-character Gmail App Password here (e.g., "abcd efgh ijkl mnop")
    
    this.fromEmail = this.emailMode === 'production' ? GMAIL_USER : "hello@example.com";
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
        
        this.smtpTransporter = nodemailer.createTransport({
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
      // Production mode - Gmail SMTP
      if (GMAIL_APP_PASSWORD) {
        this.smtpTransporter = nodemailer.createTransport({
          service: 'gmail',
          auth: {
            user: GMAIL_USER,
            pass: GMAIL_APP_PASSWORD
          }
        });
        
        console.log('[EmailService] Gmail SMTP initialized');
        console.log('[EmailService] Mode: Production (emails will be sent to real addresses)');
        console.log('[EmailService] From:', this.fromEmail);
      } else {
        console.warn('[EmailService] Gmail App Password not configured');
        console.warn('[EmailService] To send real emails, add your Gmail App Password');
        console.warn('[EmailService] Get it from: https://myaccount.google.com/apppasswords');
      }
    }
  }

  private isMailtrapConfigured(): boolean {
    // For testing mode, we just need a from email address
    return !!this.fromEmail;
  }

  private async sendViaMailtrap(params: EmailParams): Promise<boolean> {
    try {
      console.log(`[EmailService] Sending email via Mailtrap SMTP: ${params.to}`);
      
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
      
      // Try to extract more specific error info
      if (error.response?.data) {
        console.error('[EmailService] Error details:', error.response.data);
      }
      
      // Check if it's an authentication error
      if (error.response?.status === 401) {
        console.log('[EmailService] Authentication failed. Please check your API token.');
        console.log('[EmailService] Token should be from: https://mailtrap.io/api-tokens');
      }
      
      // Check if it's an inbox ID error
      if (error.message?.includes('inbox')) {
        console.log('[EmailService] Inbox ID might be incorrect. Using default: 3264379');
        console.log('[EmailService] Check your inbox ID at: https://mailtrap.io/inboxes');
      }
      
      return false;
    }
  }

  private async sendViaGmail(params: EmailParams): Promise<boolean> {
    try {
      console.log(`[EmailService] Sending email via Gmail SMTP: ${params.to}`);
      
      if (!this.smtpTransporter) {
        console.error('[EmailService] Gmail SMTP transporter not initialized');
        console.error('[EmailService] Please add your Gmail App Password in emailService.ts');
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
      
      console.log(`[EmailService] Email sent successfully via Gmail!`);
      console.log(`[EmailService] Message ID:`, info.messageId);
      console.log(`[EmailService] Email sent to:`, params.to);
      return true;
    } catch (error: any) {
      console.error('[EmailService] Gmail SMTP error:', error.message);
      
      if (error.code === 'EAUTH') {
        console.error('[EmailService] Authentication failed. Please check your Gmail App Password');
        console.error('[EmailService] Get an App Password from: https://myaccount.google.com/apppasswords');
      }
      
      return false;
    }
  }

  public async sendEmail(params: EmailParams): Promise<boolean> {
    console.log(`[EmailService] Attempting to send email to: ${params.to}`);
    console.log(`[EmailService] Mode: ${this.emailMode}`);
    
    if (this.emailMode === 'production') {
      // Send real email via Gmail SMTP
      const sent = await this.sendViaGmail(params);
      if (sent) {
        console.log(`[EmailService] Email sent successfully via Gmail`);
        return true;
      }
    } else {
      // Send to Mailtrap sandbox
      const sent = await this.sendViaMailtrap(params);
      if (sent) {
        console.log(`[EmailService] Email sent successfully via Mailtrap`);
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
            <li>Personal profile analysis</li>
            <li>Business overview and insights</li>
            <li>Operational recommendations</li>
            <li>Role objectives and goals</li>
          </ul>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${analysisUrl}" class="button">View Your Analysis</a>
          </div>
          <p>This link will be active for 30 days. We recommend reviewing your analysis soon and providing feedback to help us improve.</p>
          <p>Best regards,<br>The AI Business Insights Team</p>
        `
      }),
      text: `Your Business Analysis is Complete!\n\nHi ${customerName},\n\nYour business analysis has been completed and is ready for review.\n\nView your analysis: ${analysisUrl}\n\nThis link will be active for 30 days.\n\nBest regards,\nThe AI Business Insights Team`
    };
  }

  private getTwoFactorAuthTemplate(variables: Record<string, any>): EmailTemplate {
    const { code } = variables;
    
    return {
      subject: 'Your Two-Factor Authentication Code',
      html: this.generateEmailHtml({
        title: 'Two-Factor Authentication',
        content: `
          <p>Your verification code is:</p>
          <div style="text-align: center; margin: 30px 0;">
            <div style="font-size: 32px; font-weight: bold; background: #f0f0f0; padding: 20px; border-radius: 8px; display: inline-block; letter-spacing: 4px;">${code}</div>
          </div>
          <p>This code will expire in 10 minutes for security reasons.</p>
          <p>If you didn't request this code, please ignore this email.</p>
        `
      }),
      text: `Your Two-Factor Authentication Code\n\nYour verification code is: ${code}\n\nThis code will expire in 10 minutes.\n\nIf you didn't request this code, please ignore this email.`
    };
  }

  private getStrategyFormInvitationTemplate(variables: Record<string, any>): EmailTemplate {
    const { customerName, strategyFormUrl, magicToken } = variables;
    
    return {
      subject: 'Complete Your Strategy Form - AI Business Insights',
      html: this.generateEmailHtml({
        title: 'Complete Your Strategy Form',
        content: `
          <p>Hi ${customerName},</p>
          <p>Thank you for choosing our AI Business Insights platform! We're ready to create your personalized business analysis.</p>
          <p>To get started, please complete your strategy form using the secure link below:</p>
          <div style="text-align: center; margin: 30px 0;">
            <a href="${strategyFormUrl}?token=${magicToken}" class="button">Complete Strategy Form</a>
          </div>
          <p>This secure link is personalized for you and will help us:</p>
          <ul>
            <li>Understand your business goals and challenges</li>
            <li>Tailor our AI analysis to your specific needs</li>
            <li>Provide more accurate and actionable insights</li>
          </ul>
          <p>The form should take about 10-15 minutes to complete.</p>
          <p>Best regards,<br>The AI Business Insights Team</p>
        `
      }),
      text: `Complete Your Strategy Form - AI Business Insights\n\nHi ${customerName},\n\nThank you for choosing our platform! Please complete your strategy form:\n\n${strategyFormUrl}?token=${magicToken}\n\nThis will help us provide more accurate and actionable insights.\n\nBest regards,\nThe AI Business Insights Team`
    };
  }

  private generateEmailHtml(data: { title: string; content: string }): string {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
          body { 
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
            line-height: 1.6;
            color: #333;
            margin: 0;
            padding: 0;
          }
          .container { 
            max-width: 600px; 
            margin: 0 auto; 
            background: #ffffff;
          }
          .header { 
            background: linear-gradient(135deg, #1a73e8 0%, #4285f4 100%);
            color: white; 
            padding: 30px 20px;
            text-align: center;
          }
          .header h1 {
            margin: 0;
            font-size: 24px;
            font-weight: 600;
          }
          .content { 
            padding: 30px 20px;
          }
          .button { 
            display: inline-block; 
            padding: 12px 30px; 
            background: linear-gradient(135deg, #1a73e8 0%, #4285f4 100%);
            color: white !important; 
            text-decoration: none; 
            border-radius: 6px;
            font-weight: 500;
            transition: all 0.2s ease;
          }
          .button:hover {
            transform: translateY(-1px);
            box-shadow: 0 4px 12px rgba(26, 115, 232, 0.3);
          }
          ul {
            padding-left: 20px;
          }
          li {
            margin-bottom: 8px;
          }
          .footer {
            background: #f8f9fa;
            padding: 20px;
            text-align: center;
            font-size: 14px;
            color: #666;
            border-top: 1px solid #e8eaed;
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>${data.title}</h1>
          </div>
          <div class="content">
            ${data.content}
          </div>
          <div class="footer">
            <p>AI Business Insights Platform<br>
            Transforming professional communication through intelligent workflow management</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  private stripHtml(html: string): string {
    return html
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .trim();
  }

  private textToHtml(text: string): string {
    return text
      .replace(/\n\n/g, '</p><p>')
      .replace(/\n/g, '<br>')
      .replace(/^/, '<p>')
      .replace(/$/, '</p>');
  }

  // Test method for development
  public async sendTestEmail(to: string): Promise<boolean> {
    return this.sendEmail({
      to,
      subject: 'Test Email from AI Business Insights Platform',
      html: this.generateEmailHtml({
        title: 'Test Email',
        content: `
          <p>This is a test email from the AI Business Insights Platform.</p>
          <p>If you're receiving this, the email service is working correctly!</p>
          <p>Timestamp: ${new Date().toISOString()}</p>
        `
      }),
      category: 'test'
    });
  }
}

// Create singleton instance
export const emailService = new EmailService();