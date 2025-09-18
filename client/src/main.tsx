// Initialize Sentry as early as possible in React
import * as Sentry from "@sentry/react";

Sentry.init({
  dsn: import.meta.env.VITE_SENTRY_DSN || "https://2ea1ced379a6a065f63d141e9e56a68d@o4509869951942656.ingest.us.sentry.io/4509869970554880",
  environment: import.meta.env.MODE || 'development',
  release: `APP.EVA@${import.meta.env.VITE_APP_VERSION || '1.0.0'}`,
  
  // Set initial scope tags
  initialScope: {
    tags: {
      app: 'APP.EVA',
      component: 'frontend',
      service: 'webapp',
      browser: navigator.userAgent.includes('Chrome') ? 'chrome' : 
               navigator.userAgent.includes('Firefox') ? 'firefox' : 
               navigator.userAgent.includes('Safari') ? 'safari' : 'other'
    }
  },
  
  // Enable default PII data collection (IP addresses, etc.)
  sendDefaultPii: true,
  
  // Enable logs to be sent to Sentry
  enableLogs: true,
  
  integrations: [
    Sentry.browserTracingIntegration({
      // Don't create spans for shared workflow requests
      shouldCreateSpanForRequest: (url: string) => {
        // Don't create spans for shared workflow API calls
        if (url.includes('/api/shared-workflow') || 
            url.includes('/api/typeform-workflow') ||
            url.includes('/step/') ||
            url.includes('/initialize')) {
          return false;
        }
        return true;
      }
    }),
    Sentry.replayIntegration(),
    // Console logging integration - only capture warnings and errors in development
    Sentry.consoleLoggingIntegration({
      levels: import.meta.env.MODE === 'development' ? ["warn", "error"] : ["error"]
    }),
    // User feedback widget integration
    Sentry.feedbackIntegration({
      colorScheme: "system", // Follows system/browser theme preference
      buttonLabel: "Report Issue",
      submitButtonLabel: "Send Feedback",
      formTitle: "Report an Issue",
      messagePlaceholder: "Describe what happened or what could be improved...",
      emailPlaceholder: "your.email@example.com",
      namePlaceholder: "Your Name",
      successMessageText: "Thank you for your feedback! We'll review it shortly.",
      isRequiredText: "(required)",
      showBranding: false, // Hide Sentry branding
      showEmail: true,
      showName: true,
      autoInject: true, // Automatically inject the feedback button
      triggerLabel: "Report Issue", // Floating button label
      triggerAriaLabel: "Open feedback form to report an issue",
      themeLight: {
        submitBackground: "rgb(37, 99, 235)", // Blue-600
        submitBackgroundHover: "rgb(29, 78, 216)", // Blue-700
        submitBorder: "rgb(37, 99, 235)",
        submitOutlineFocus: "rgb(147, 197, 253)", // Blue-300
      },
      themeDark: {
        submitBackground: "rgb(37, 99, 235)", // Blue-600
        submitBackgroundHover: "rgb(29, 78, 216)", // Blue-700
        submitBorder: "rgb(37, 99, 235)",
        submitOutlineFocus: "rgb(30, 58, 138)", // Blue-900
      }
    })
  ],
  
  // Performance Monitoring Configuration
  tracesSampleRate: 1.0, // Capture 100% of transactions for performance monitoring
  replaysSessionSampleRate: 0.1,
  replaysOnErrorSampleRate: 1.0,
  
  // Control distributed tracing targets
  // Exclude shared-workflow endpoints from tracing to prevent Sentry interference
  tracePropagationTargets: [
    "localhost",
    /^https?:\/\/.*\.replit\.app/,
    /^https?:\/\/.*\.replit\.dev/,
    // Only trace API endpoints that are NOT shared-workflow related
    /\/api\/(?!shared-workflow|typeform-workflow).*/
  ],
  
  // Additional options for better error context
  attachStacktrace: true,
  
  beforeSend(event) {
    // Filter out browser extension errors
    if (event.exception?.values?.[0]?.stacktrace?.frames?.some(frame => 
      frame.filename?.includes('extension://') || 
      frame.filename?.includes('moz-extension://')
    )) {
      return null;
    }
    
    // Add custom tags for better organization
    event.tags = {
      ...event.tags,
      app: 'APP.EVA',
      source: 'APP.EVA-Frontend',
      path: window.location.pathname,
      viewport: `${window.innerWidth}x${window.innerHeight}`
    };
    
    // Categorize frontend errors
    const errorMessage = event.exception?.values?.[0]?.value || '';
    const errorType = event.exception?.values?.[0]?.type || '';
    
    // React component errors
    if (errorType.includes('React') || errorMessage.includes('React')) {
      event.tags.errorType = 'react-component';
      event.tags.errorCategory = 'frontend';
    }
    // API/Network errors
    else if (errorMessage.includes('fetch') || 
             errorMessage.includes('Failed to fetch') ||
             errorMessage.includes('NetworkError')) {
      event.tags.errorType = 'network';
      event.tags.errorCategory = 'api';
      event.level = 'warning'; // Network errors are often transient
    }
    // Validation errors
    else if (errorMessage.includes('validation') || 
             errorMessage.includes('invalid')) {
      event.tags.errorType = 'validation';
      event.tags.errorCategory = 'user-input';
      event.level = 'warning';
    }
    // Field analysis tracking
    else if (event.message?.includes('Field Analysis') || 
             event.message?.includes('Shared Analysis')) {
      event.tags.errorType = 'field-analysis';
      event.tags.errorCategory = 'monitoring';
    }
    // Workflow specific errors
    else if (errorMessage.includes('workflow') || 
             errorMessage.includes('step')) {
      event.tags.errorType = 'workflow';
      event.tags.errorCategory = 'business-logic';
    }
    
    // Add user context if available
    const userString = localStorage.getItem('user');
    if (userString) {
      try {
        const user = JSON.parse(userString);
        event.user = {
          id: user.id?.toString(),
          username: user.username,
          email: user.username, // Using username as email since it's an email format
          role: user.role
        };
      } catch (e) {
        // Ignore parsing errors
      }
    }
    
    // Add page context
    event.contexts = {
      ...event.contexts,
      page: {
        url: window.location.href,
        referrer: document.referrer,
        title: document.title,
        viewport: {
          width: window.innerWidth,
          height: window.innerHeight
        }
      }
    };
    
    // Log to console in development (only warnings and errors)
    if (import.meta.env.MODE === 'development' && event.level && ['warning', 'error', 'fatal'].includes(event.level)) {
      console.log('📊 [APP.EVA] Sentry Event:', {
        message: event.message || event.exception?.values?.[0]?.value,
        level: event.level,
        errorType: event.tags?.errorType,
        errorCategory: event.tags?.errorCategory,
        user: event.user?.username
      });
    }
    
    return event;
  }
});

import { createRoot } from "react-dom/client";
import { StrictMode } from "react";
import App from "./App";
import "./index.css";
import { setupConsoleFilter } from "./utils/consoleFilter";

// Setup console filter to suppress browser extension errors
setupConsoleFilter();

// Wrap App with Sentry Error Boundary
const SentryApp = Sentry.withErrorBoundary(App, {
  fallback: ({ error, resetError }) => (
    <div className="flex items-center justify-center min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="text-center p-8 max-w-md">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-4">
          Something went wrong
        </h1>
        <p className="text-gray-600 dark:text-gray-400 mb-6">
          We've been notified about this error and will look into it.
        </p>
        <button
          onClick={resetError}
          className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors"
        >
          Try again
        </button>
      </div>
    </div>
  ),
  beforeCapture: (scope, error: unknown) => {
    scope.setTag("errorBoundary", true);
    scope.setTag("app", "APP.EVA");
    scope.setTag("errorCategory", "react-boundary");
    scope.setContext("errorBoundary", {
      componentStack: error instanceof Error ? error.stack : String(error),
      timestamp: new Date().toISOString()
    });
  }
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <SentryApp />
  </StrictMode>
);
