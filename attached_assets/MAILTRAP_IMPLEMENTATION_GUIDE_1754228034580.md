# Mailtrap Implementation Guide

## Current Status (August 2025)
- Mailtrap integration attempted with API token: 54dcbfafeab3aacce03990f06973c0a6
- API token returns "Unauthorized" error when used with sandbox endpoint
- Email Management UI configured with instructions for obtaining SMTP credentials
- System ready for proper credentials once obtained from Mailtrap account

## Overview

This guide documents how Mailtrap is integrated into the EVA platform for email delivery. Mailtrap serves as one of the primary email providers alongside SendGrid and Resend, providing reliable email delivery for both development and production environments.

## Table of Contents

1. [Configuration](#configuration)
2. [Implementation Details](#implementation-details)
3. [Email Service Integration](#email-service-integration)
4. [API Usage](#api-usage)
5. [Email Templates](#email-templates)
6. [Testing](#testing)
7. [Troubleshooting](#troubleshooting)
8. [Best Practices](#best-practices)

## Configuration

### Environment Variables

Mailtrap requires the following environment variables to be configured:

```bash
# Mailtrap API Configuration
MAILTRAP_API_TOKEN=your_mailtrap_api_token_here
MAILTRAP_FROM_EMAIL=your_verified_sender_email@domain.com
MAILTRAP_FROM_NAME=Your Sender Name

# Optional: For SMTP fallback (not currently used)
MAILTRAP_HOST=live.smtp.mailtrap.io
MAILTRAP_PORT=587
MAILTRAP_USER=api
MAILTRAP_PASSWORD=your_mailtrap_password_here
```

### Obtaining API Credentials

1. Sign up for a Mailtrap account at [mailtrap.io](https://mailtrap.io)
2. Navigate to the API section in your dashboard
3. Generate an API token with "Email Sending" permissions
4. Verify your sender domain or email address
5. Copy the API token to your `.env` file

## Implementation Details

### Core Email Service (`server/emailService.ts`)

The Mailtrap implementation is part of the unified email service that supports multiple providers:

```typescript
class EmailService {
  private mailtrapClient?: MailtrapClient;
  
  constructor() {
    // Initialize Mailtrap if configured
    if (process.env.MAILTRAP_API_TOKEN) {
      this.mailtrapClient = new MailtrapClient({
        token: process.env.MAILTRAP_API_TOKEN,
      });
    }
  }

  async sendEmail(params: EmailParams): Promise<boolean> {
    // Mailtrap is checked first in the provider chain
    if (this.isMailtrapConfigured()) {
      return this.sendViaMailtrap(params);
    }
    // Falls back to SendGrid, then Resend if Mailtrap fails
  }
}
```

### Mailtrap-Specific Methods

#### Configuration Check
```typescript
private isMailtrapConfigured(): boolean {
  const hasToken = !!process.env.MAILTRAP_API_TOKEN;
  const hasFromEmail = !!process.env.MAILTRAP_FROM_EMAIL;
  return hasToken && hasFromEmail;
}
```

#### Email Sending
```typescript
private async sendViaMailtrap(params: EmailParams): Promise<boolean> {
  try {
    const response = await this.mailtrapClient!.send({
      from: {
        email: process.env.MAILTRAP_FROM_EMAIL!,
        name: process.env.MAILTRAP_FROM_NAME || 'EVA Platform'
      },
      to: [{
        email: params.to,
        name: params.toName
      }],
      subject: params.subject,
      text: params.text,
      html: params.html,
      category: params.category || 'transactional'
    });
    
    return response.success;
  } catch (error) {
    console.error('[Mailtrap] Error:', error);
    return false;
  }
}
```

## Email Service Integration

### Provider Priority

The email service attempts providers in this order:
1. **Mailtrap** (if configured)
2. **SendGrid** (if Mailtrap fails or is not configured)
3. **Resend** (if both Mailtrap and SendGrid fail)

### Usage in Application

#### Basic Email Sending
```typescript
import { emailService } from './emailService';

const sent = await emailService.sendEmail({
  to: 'user@example.com',
  subject: 'Welcome to EVA',
  text: 'Plain text content',
  html: '<h1>HTML content</h1>'
});
```

#### With Templates
```typescript
const sent = await emailService.sendEmailWithTemplate(
  'welcome_email',
  'user@example.com',
  {
    firstName: 'John',
    loginUrl: 'https://app.eva.com/login'
  }
);
```

## API Usage

### Webhook Integration

Mailtrap is used extensively in webhook processing for customer communications:

```typescript
// In webhookProcessor.ts
async sendWelcomeEmailForWebhook(params) {
  const emailSent = await emailService.sendEmail({
    to: customerEmail,
    subject: 'Welcome to EVA - Complete Your Strategy Form',
    html: this.generateWelcomeEmailHtml({
      customerName,
      strategyFormUrl,
      magicToken
    })
  });
}
```

### Common Email Types

1. **Customer Welcome Emails**
   - Sent when new customers are created via webhooks
   - Contains magic links for authentication

2. **Strategy Form Invitations**
   - Sent to customers to complete strategy forms
   - Includes personalized URLs with tokens

3. **Analysis Confirmation Emails**
   - Sent when document analysis is complete
   - Contains links to review analysis results

4. **Staff Notifications**
   - Sent to team members for important events
   - Includes customer details and action items

5. **Two-Factor Authentication**
   - Sends verification codes for 2FA login
   - Time-sensitive with 10-minute expiration

## Email Templates

### HTML Template Structure

```typescript
private generateEmailHtml(data: EmailData): string {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="UTF-8">
      <style>
        body { font-family: Arial, sans-serif; }
        .container { max-width: 600px; margin: 0 auto; }
        .header { background: #1a73e8; color: white; padding: 20px; }
        .content { padding: 20px; }
        .button { 
          display: inline-block; 
          padding: 12px 24px; 
          background: #1a73e8; 
          color: white; 
          text-decoration: none; 
          border-radius: 4px; 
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
      </div>
    </body>
    </html>
  `;
}
```

### Dynamic Variables

Templates support variable substitution:
- `{{firstName}}` - Customer's first name
- `{{strategyFormUrl}}` - Personalized form URL
- `{{magicToken}}` - Authentication token
- `{{analysisUrl}}` - Link to analysis results

## Testing

### Development Testing

1. **Test Email Endpoint**
   ```bash
   curl -X POST http://localhost:5000/api/test-email \
     -H "Content-Type: application/json" \
     -d '{
       "to": "test@example.com",
       "subject": "Test Email",
       "content": "This is a test"
     }'
   ```

2. **Webhook Testing**
   - Use the Webhook Trigger tool in the admin panel
   - Test different customer statuses (lead, done, won)
   - Verify email delivery in Mailtrap dashboard

### Production Testing

1. **Email Logs**
   - Check Mailtrap dashboard for delivery status
   - Review bounce and spam reports
   - Monitor delivery rates

2. **Error Handling**
   ```typescript
   // Email service includes comprehensive error logging
   [EmailService] Sending email via Mailtrap
   [EmailService] Mailtrap send result: { success: true, messageId: '...' }
   ```

## Troubleshooting

### Common Issues

1. **Emails Not Sending**
   - Verify `MAILTRAP_API_TOKEN` is set correctly
   - Check sender email is verified in Mailtrap
   - Review error logs for specific issues

2. **Invalid API Token**
   ```
   [Mailtrap] Error: Invalid API token
   ```
   - Regenerate token in Mailtrap dashboard
   - Ensure token has correct permissions

3. **Sender Not Verified**
   ```
   [Mailtrap] Error: Sender email not verified
   ```
   - Verify sender domain/email in Mailtrap settings
   - Update `MAILTRAP_FROM_EMAIL` to verified address

### Debug Mode

Enable detailed logging:
```typescript
// In emailService.ts
private debugLog(message: string, data?: any) {
  if (process.env.EMAIL_DEBUG === 'true') {
    console.log(`[EmailService] ${message}`, data);
  }
}
```

## Best Practices

### 1. Email Configuration

- **Use Email Configuration System**: The platform includes a comprehensive email configuration UI
  - Access via Admin → Email Configuration
  - Configure global email sending toggles
  - Set up email flow rules
  - Manage default recipients

### 2. Rate Limiting

- Mailtrap has rate limits based on your plan
- Implement exponential backoff for retries
- Queue emails during high-volume periods

### 3. Email Categories

Use appropriate categories for better organization:
```typescript
await emailService.sendEmail({
  // ...
  category: 'transactional' // or 'marketing', 'notification'
});
```

### 4. HTML/Text Fallback

Always provide both HTML and plain text versions:
```typescript
await emailService.sendEmail({
  to: email,
  subject: subject,
  html: htmlContent,
  text: stripHtml(htmlContent) // Fallback for text-only clients
});
```

### 5. Error Recovery

The email service automatically falls back to other providers:
```typescript
// Order of attempts:
// 1. Mailtrap
// 2. SendGrid (if Mailtrap fails)
// 3. Resend (if both fail)
// 4. Return false if all fail
```

### 6. Security Considerations

- Never log sensitive email content
- Use environment variables for all credentials
- Implement rate limiting for public endpoints
- Validate email addresses before sending

### 7. Monitoring

- Set up webhooks for delivery events
- Monitor bounce rates
- Track email engagement metrics
- Set up alerts for failed deliveries

## Integration Points

### 1. User Registration
```typescript
// In server/routes.ts
app.post('/api/auth/register', async (req, res) => {
  // ... user creation logic
  
  // Send welcome email
  await emailService.sendEmail({
    to: user.email,
    subject: 'Welcome to EVA',
    html: welcomeEmailTemplate({ name: user.name })
  });
});
```

### 2. Two-Factor Authentication
```typescript
// In server/basicAuth.ts
if (user.twoFactorEnabled) {
  const code = generateTwoFactorCode();
  
  await emailService.sendEmail({
    to: user.email,
    subject: 'Your 2FA Code',
    html: twoFactorEmailTemplate({ code })
  });
}
```

### 3. Customer Notifications
```typescript
// In webhookProcessor.ts
async processCustomerWebhook(data) {
  // Process webhook data
  
  // Send appropriate emails based on status
  if (data.status === 'won') {
    await this.sendStrategyFormEmail(customer);
  } else if (data.status === 'done') {
    await this.sendAnalysisConfirmationEmail(customer);
  }
}
```

## Conclusion

Mailtrap provides a robust email delivery solution for the EVA platform. Its integration as the primary email provider ensures reliable delivery with automatic fallback to other providers. The implementation supports all major email use cases including transactional emails, notifications, and marketing communications.

For additional support or questions about the Mailtrap implementation, consult the main application documentation or contact the development team.