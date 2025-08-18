import { emailService } from './server/services/emailService';

async function sendWelcomeEmail() {
  try {
    console.log('📧 Sending welcome email to effortless@processperfect.com.au...');
    
    const result = await emailService.sendEmail({
      to: 'effortless@processperfect.com.au',
      toName: 'EffortlessVA User',
      subject: 'Welcome to TradieVA',
      text: `Welcome to TradieVA! Please click on this link:
https://app.effortlessva.ai/share/a8657a083bc55edc30d99a129f300968d3678e232ce17a7da3c5abe9cc5ffe0f`,
      html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Welcome to TradieVA</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f7f7f7;">
  <table cellpadding="0" cellspacing="0" border="0" width="100%" style="min-height: 100vh; background-color: #f7f7f7;">
    <tr>
      <td align="center" style="padding: 40px 20px;">
        <table cellpadding="0" cellspacing="0" border="0" style="max-width: 600px; width: 100%; background-color: #ffffff; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
          <!-- Header -->
          <tr>
            <td style="padding: 40px 40px 20px 40px; text-align: center; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); border-radius: 8px 8px 0 0;">
              <h1 style="margin: 0; color: #ffffff; font-size: 28px; font-weight: 600;">Welcome to TradieVA!</h1>
            </td>
          </tr>
          
          <!-- Content -->
          <tr>
            <td style="padding: 40px;">
              <p style="margin: 0 0 24px 0; color: #333333; font-size: 16px; line-height: 1.6;">
                Welcome to TradieVA's EffortlessVA Platform! We're excited to have you on board.
              </p>
              
              <p style="margin: 0 0 32px 0; color: #333333; font-size: 16px; line-height: 1.6;">
                Please click on the link below to access your personalized analysis:
              </p>
              
              <div style="text-align: center; margin: 32px 0;">
                <a href="https://app.effortlessva.ai/share/a8657a083bc55edc30d99a129f300968d3678e232ce17a7da3c5abe9cc5ffe0f" 
                   style="display: inline-block; padding: 14px 32px; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: #ffffff; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 16px;">
                  Access Your Analysis
                </a>
              </div>
              
              <p style="margin: 32px 0 0 0; color: #666666; font-size: 14px; line-height: 1.6;">
                Or copy and paste this link into your browser:<br>
                <a href="https://app.effortlessva.ai/share/a8657a083bc55edc30d99a129f300968d3678e232ce17a7da3c5abe9cc5ffe0f" 
                   style="color: #667eea; text-decoration: underline; word-break: break-all;">
                  https://app.effortlessva.ai/share/a8657a083bc55edc30d99a129f300968d3678e232ce17a7da3c5abe9cc5ffe0f
                </a>
              </p>
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="padding: 20px 40px 40px 40px; border-top: 1px solid #eeeeee;">
              <p style="margin: 0; color: #999999; font-size: 14px; text-align: center;">
                Best regards,<br>
                <strong style="color: #667eea;">The EffortlessVA Team</strong>
              </p>
              <p style="margin: 16px 0 0 0; color: #999999; font-size: 12px; text-align: center;">
                © 2025 TradieVA's EffortlessVA Platform. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
      `.trim()
    });
    
    if (result) {
      console.log('✅ Email sent successfully!');
    } else {
      console.error('❌ Failed to send email');
    }
  } catch (error) {
    console.error('❌ Error sending email:', error);
  }
  
  process.exit(0);
}

// Run the function
sendWelcomeEmail();