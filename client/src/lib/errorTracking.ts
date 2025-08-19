import * as Sentry from '@sentry/react';

/**
 * Enhanced error tracking utilities for Sentry integration
 */

export interface ErrorContext {
  tags?: Record<string, string>;
  extra?: Record<string, any>;
  user?: {
    id?: string;
    username?: string;
    email?: string;
    role?: string;
  };
  level?: 'fatal' | 'error' | 'warning' | 'info' | 'debug';
}

/**
 * Track an error with enhanced context
 */
export function trackError(error: Error | string, context?: ErrorContext) {
  const message = typeof error === 'string' ? error : error.message;
  
  Sentry.withScope((scope) => {
    // Set custom tags
    if (context?.tags) {
      Object.entries(context.tags).forEach(([key, value]) => {
        scope.setTag(key, value);
      });
    }
    
    // Set extra context
    if (context?.extra) {
      Object.entries(context.extra).forEach(([key, value]) => {
        scope.setExtra(key, value);
      });
    }
    
    // Set user context if provided
    if (context?.user) {
      scope.setUser(context.user);
    }
    
    // Set severity level
    if (context?.level) {
      scope.setLevel(context.level);
    }
    
    // Capture the error
    if (typeof error === 'string') {
      Sentry.captureMessage(message, context?.level || 'error');
    } else {
      Sentry.captureException(error);
    }
  });
}

/**
 * Track API errors with specific context
 */
export function trackApiError(
  endpoint: string,
  status: number,
  error: Error | string,
  method: string = 'GET'
) {
  trackError(error, {
    tags: {
      type: 'api_error',
      endpoint,
      method,
      status: status.toString(),
    },
    extra: {
      url: endpoint,
      statusCode: status,
      timestamp: new Date().toISOString(),
    },
    level: status >= 500 ? 'error' : 'warning',
  });
}

/**
 * Track component errors with React context
 */
export function trackComponentError(
  componentName: string,
  error: Error,
  errorInfo?: React.ErrorInfo
) {
  trackError(error, {
    tags: {
      type: 'component_error',
      component: componentName,
    },
    extra: {
      componentStack: errorInfo?.componentStack,
      errorBoundary: true,
      timestamp: new Date().toISOString(),
    },
    level: 'error',
  });
}

/**
 * Track performance issues
 */
export function trackPerformanceIssue(
  operation: string,
  duration: number,
  threshold: number
) {
  if (duration > threshold) {
    Sentry.captureMessage(`Slow operation: ${operation}`, 'warning');
    Sentry.setContext('performance', {
      operation,
      duration: `${duration}ms`,
      threshold: `${threshold}ms`,
      exceeded: `${duration - threshold}ms`,
    });
  }
}

/**
 * Track user actions for better debugging context
 */
export function trackUserAction(action: string, data?: Record<string, any>) {
  Sentry.addBreadcrumb({
    message: action,
    category: 'user-action',
    level: 'info',
    data,
    timestamp: Date.now() / 1000,
  });
}

/**
 * Track feature usage
 */
export function trackFeatureUsage(feature: string, metadata?: Record<string, any>) {
  Sentry.addBreadcrumb({
    message: `Feature used: ${feature}`,
    category: 'feature',
    level: 'info',
    data: metadata,
    timestamp: Date.now() / 1000,
  });
}

/**
 * Set user context for all subsequent errors
 */
export function setUserContext(user: { id: string; username: string; role: string }) {
  Sentry.setUser({
    id: user.id,
    username: user.username,
    email: user.username, // username is email format in this app
    role: user.role,
  });
}

/**
 * Clear user context (e.g., on logout)
 */
export function clearUserContext() {
  Sentry.setUser(null);
}

/**
 * Capture user feedback programmatically
 */
export function captureUserFeedback(
  name: string,
  email: string,
  message: string,
  associatedEventId?: string
) {
  const eventId = associatedEventId || Sentry.lastEventId();
  
  if (eventId) {
    const feedback = {
      event_id: eventId,
      name: name || 'Anonymous',
      email: email || 'unknown@example.com',
      comments: message,
    };
    
    // Note: This requires the feedback widget to be configured
    // The feedback will be associated with the last error if no eventId is provided
    Sentry.captureMessage(`User Feedback: ${message}`, 'info');
    Sentry.setContext('feedback', feedback);
  }
}

/**
 * Measure performance of a function
 */
export function measurePerformance(name: string, fn: () => void) {
  const startTime = performance.now();
  
  try {
    fn();
    const duration = performance.now() - startTime;
    
    Sentry.addBreadcrumb({
      message: `Performance: ${name}`,
      category: 'performance',
      level: 'info',
      data: { duration: `${duration}ms` },
      timestamp: Date.now() / 1000,
    });
    
    return duration;
  } catch (error) {
    const duration = performance.now() - startTime;
    Sentry.addBreadcrumb({
      message: `Performance (failed): ${name}`,
      category: 'performance',
      level: 'error',
      data: { duration: `${duration}ms`, error: String(error) },
      timestamp: Date.now() / 1000,
    });
    throw error;
  }
}

/**
 * Profiling wrapper for async operations
 */
export async function profileAsyncOperation<T>(
  name: string,
  operation: () => Promise<T>,
  warningThreshold?: number
): Promise<T> {
  const startTime = performance.now();
  
  try {
    const result = await operation();
    const duration = performance.now() - startTime;
    
    Sentry.addBreadcrumb({
      message: `Async operation completed: ${name}`,
      category: 'performance',
      level: 'info',
      data: { duration: `${duration}ms` },
      timestamp: Date.now() / 1000,
    });
    
    if (warningThreshold && duration > warningThreshold) {
      trackPerformanceIssue(name, duration, warningThreshold);
    }
    
    return result;
  } catch (error) {
    const duration = performance.now() - startTime;
    
    Sentry.addBreadcrumb({
      message: `Async operation failed: ${name}`,
      category: 'performance',
      level: 'error',
      data: { duration: `${duration}ms`, error: String(error) },
      timestamp: Date.now() / 1000,
    });
    
    throw error;
  }
}

export default {
  trackError,
  trackApiError,
  trackComponentError,
  trackPerformanceIssue,
  trackUserAction,
  trackFeatureUsage,
  setUserContext,
  clearUserContext,
  captureUserFeedback,
  measurePerformance,
  profileAsyncOperation,
};