/**
 * Rate limiting middleware configuration for APP.EVA
 * Provides different rate limits for public, authenticated, and super_admin users
 */

import rateLimit from 'express-rate-limit';
import { Request, Response } from 'express';

/**
 * Default IP key generator for IPv6 compatibility
 */
const getClientIp = (req: any): string => {
  // Check for forwarded IP addresses (common in production with proxies)
  const forwarded = req.headers['x-forwarded-for'] || req.headers['x-real-ip'];
  if (forwarded) {
    // Take the first IP if there are multiple
    return forwarded.toString().split(',')[0].trim();
  }
  // Fall back to connection remote address
  return req.connection?.remoteAddress || req.ip || 'unknown';
};

/**
 * Custom key generator that uses IP for anonymous users and user ID for authenticated users
 * Properly handles IPv6 addresses
 */
export const keyGenerator = (req: any): string => {
  if (req.user?.id) {
    return `user-${req.user.id}`;
  }
  // Use custom IP getter for proper IPv6 handling
  return getClientIp(req);
};

/**
 * Skip rate limiting for super_admin users
 */
export const skipForSuperAdmin = (req: any): boolean => {
  return req.user?.role === 'super_admin';
};

/**
 * Standard rate limiter for authenticated routes
 * More generous limits for logged-in users
 */
export const authenticatedRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 requests per window
  message: 'Too many requests from this account, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator,
  skip: skipForSuperAdmin,
});

/**
 * Strict rate limiter for public API routes
 * Lower limits to prevent abuse
 */
export const publicApiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30, // 30 requests per window for public endpoints
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => getClientIp(req),
  skip: (req: any) => req.user?.id ? skipForSuperAdmin(req) : false,
});

/**
 * Very strict rate limiter for sensitive operations
 * Used for things like password resets, account creation
 */
export const strictRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 5, // 5 requests per hour
  message: 'Too many attempts, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator,
  skipSuccessfulRequests: false,
});

/**
 * General analysis specific rate limiter
 * Balanced between public access and preventing abuse
 */
export const generalAnalysisRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50, // 50 requests per window
  message: 'Too many analysis requests, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: any) => {
    // Use meeting ID + IP combination for better granularity
    const meetingId = req.params.meetingId || req.params.submissionId || 'unknown';
    const baseKey = req.user?.id ? `user-${req.user.id}` : getClientIp(req);
    return `${baseKey}-meeting-${meetingId}`;
  },
  skip: skipForSuperAdmin,
  handler: (req: Request, res: Response) => {
    res.status(429).json({
      error: 'Rate limit exceeded',
      message: 'Too many analysis requests. Please wait a few minutes before trying again.',
      retryAfter: res.getHeader('Retry-After')
    });
  }
});

/**
 * Dynamic rate limiter that adjusts based on authentication status
 * Provides more lenient limits for authenticated users
 */
export const dynamicRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: (req: any) => {
    if (req.user?.role === 'super_admin') return 0; // Unlimited for super_admin
    if (req.user?.id) return 100; // Authenticated users
    return 30; // Public/anonymous users
  },
  message: (req: any) => {
    if (req.user?.id) {
      return 'Too many requests from this account, please try again later.';
    }
    return 'Too many requests from this IP, please try again later.';
  },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator,
  skip: skipForSuperAdmin,
});

/**
 * Rate limiter specifically for API key authenticated routes
 * Uses the API key itself as the identifier
 */
export const apiKeyRateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 1000, // 1000 requests per hour for API keys
  message: 'API key rate limit exceeded.',
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: any) => {
    const apiKey = req.headers['x-api-key'] || req.headers['authorization']?.replace('Bearer ', '');
    return apiKey ? `api-${apiKey}` : 'unknown-api';
  }
});

/**
 * Helper to create custom rate limiters for specific routes
 */
export const createCustomRateLimiter = (options: {
  windowMs?: number;
  max?: number;
  message?: string;
  skipAuth?: boolean;
}) => {
  return rateLimit({
    windowMs: options.windowMs || 15 * 60 * 1000,
    max: options.max || 50,
    message: options.message || 'Too many requests, please try again later.',
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator,
    skip: options.skipAuth ? undefined : skipForSuperAdmin,
  });
};