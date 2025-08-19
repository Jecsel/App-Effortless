// Debug script to check Sentry configuration
import * as Sentry from '@sentry/node';

console.log('🔍 Debugging Sentry Configuration...\n');

// Check environment variables
console.log('Environment Variables:');
console.log('SENTRY_DSN:', process.env.SENTRY_DSN ? 'Set ✅' : 'Missing ❌');
console.log('NODE_ENV:', process.env.NODE_ENV);

// Initialize Sentry with debug mode
console.log('\n🚀 Initializing Sentry with debug mode...');
Sentry.init({
  dsn: process.env.SENTRY_DSN,
  environment: process.env.NODE_ENV || 'development',
  debug: true, // Enable debug logging
  integrations: [
    Sentry.httpIntegration(),
    Sentry.expressIntegration()
  ],
  tracesSampleRate: 1.0,
  beforeSend(event) {
    console.log('📤 Sending event to Sentry:', {
      message: event.message,
      level: event.level,
      environment: event.environment
    });
    return event;
  }
});

// Test error capture
console.log('\n⚠️ Testing error capture...');
const testError = new Error('Manual Sentry test error from debug script');
Sentry.captureException(testError);

console.log('\n📨 Testing manual message...');
Sentry.captureMessage('Test message from debug script', 'info');

// Wait for Sentry to send
setTimeout(() => {
  console.log('\n✅ Debug script completed. Check your Sentry dashboard.');
  process.exit(0);
}, 2000);