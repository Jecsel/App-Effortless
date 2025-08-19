// Direct test of Sentry without any existing configuration
import * as Sentry from '@sentry/node';

console.log('🧪 Testing Sentry Direct Connection...\n');

Sentry.init({
  dsn: 'https://2ea1ced379a6a065f63d141e9e56a68d@o4509869951942656.ingest.us.sentry.io/4509869970554880',
  environment: 'test',
  debug: true,
  tracesSampleRate: 1.0,
  beforeSend(event) {
    console.log('📤 Event being sent to Sentry:', event.message || event.exception?.values?.[0]?.value);
    return event;
  }
});

console.log('⚠️ Capturing test exception...');
try {
  throw new Error('Direct Sentry test error - should appear in dashboard');
} catch (error) {
  Sentry.captureException(error);
}

console.log('📨 Capturing test message...');
Sentry.captureMessage('Direct test message from script', 'warning');

console.log('👤 Setting user context...');
Sentry.setUser({ id: 'test-user', email: 'test@example.com' });

console.log('🏷️ Adding tags...');
Sentry.setTag('test', 'sentry-integration');
Sentry.setContext('test', { source: 'debug-script', timestamp: new Date() });

console.log('⚠️ Capturing another exception with context...');
Sentry.captureException(new Error('Second test error with context'));

// Wait for events to be sent
setTimeout(() => {
  console.log('\n✅ All events sent. Check your Sentry dashboard in a few minutes.');
  console.log('Dashboard URL: https://sentry.io/organizations/your-org/projects/');
  process.exit(0);
}, 3000);