// Initialize Sentry as early as possible in React
import * as Sentry from "@sentry/react";

Sentry.init({
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment: import.meta.env.MODE || 'development',
  integrations: [
    Sentry.browserTracingIntegration(),
    Sentry.replayIntegration()
  ],
  // Performance Monitoring Configuration
  tracesSampleRate: 1.0, // Capture 100% of transactions for performance monitoring
  replaysSessionSampleRate: 0.1,
  replaysOnErrorSampleRate: 1.0,
  // Control distributed tracing targets
  tracePropagationTargets: [
    "localhost",
    /^https?:\/\/.*\.replit\.app/,
    /^https?:\/\/.*\.replit\.dev/,
    /\/api\//
  ],
  beforeSend(event) {
    // Filter out browser extension errors
    if (event.exception?.values?.[0]?.stacktrace?.frames?.some(frame => 
      frame.filename?.includes('extension://') || 
      frame.filename?.includes('moz-extension://')
    )) {
      return null;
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
    scope.setContext("errorBoundary", {
      componentStack: error instanceof Error ? error.stack : String(error)
    });
  }
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <SentryApp />
  </StrictMode>
);
