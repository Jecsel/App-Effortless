// Load environment variables FIRST
import dotenv from 'dotenv';
dotenv.config();

// Initialize Sentry as early as possible
import * as Sentry from '@sentry/node';

Sentry.init({
  dsn: process.env.SENTRY_DSN || "https://2ea1ced379a6a065f63d141e9e56a68d@o4509869951942656.ingest.us.sentry.io/4509869970554880",
  environment: process.env.NODE_ENV || 'development',
  release: 'business-intelligence-platform@1.0.0',
  
  // Enable default PII data collection for better debugging
  sendDefaultPii: true,
  
  // Enable logs to be sent to Sentry
  enableLogs: true,
  
  integrations: [
    Sentry.httpIntegration({
      breadcrumbs: true
    }),
    Sentry.expressIntegration(),
    // Console logging integration - captures console.log, console.warn, and console.error
    Sentry.consoleLoggingIntegration({
      levels: ["log", "warn", "error"]
    }),
    // Capture unhandled promise rejections
    Sentry.onUncaughtExceptionIntegration({
      exitEvenIfOtherHandlersAreRegistered: false
    }),
    // Capture unhandled promise rejections
    Sentry.onUnhandledRejectionIntegration({
      mode: 'warn'
    })
  ],
  
  // Performance Monitoring Configuration  
  tracesSampleRate: 1.0, // Capture 100% of transactions for performance monitoring
  
  // Profile sample rate for performance profiling
  profilesSampleRate: 1.0,
  
  // Add attachStacktrace to get more context
  attachStacktrace: true,
  
  // Set max breadcrumbs for better debugging
  maxBreadcrumbs: 100,
  
  // Capture console logs as breadcrumbs
  beforeBreadcrumb(breadcrumb) {
    // Filter out noisy breadcrumbs
    if (breadcrumb.category === 'console' && breadcrumb.level === 'debug') {
      return null;
    }
    return breadcrumb;
  },
  
  beforeSend(event, hint) {
    // Filter out sensitive data but keep PII that we explicitly want
    if (event.request?.headers) {
      // Remove only auth tokens, keep other headers for debugging
      delete event.request.headers['authorization'];
      delete event.request.headers['x-api-key'];
      // Keep cookie header but sanitize sensitive values
      if (event.request.headers['cookie']) {
        event.request.headers['cookie'] = event.request.headers['cookie']
          .split(';')
          .map(cookie => {
            const [name] = cookie.trim().split('=');
            return `${name}=[REDACTED]`;
          })
          .join('; ');
      }
    }
    
    // Add custom tags for better error grouping
    event.tags = {
      ...event.tags,
      component: event.request?.url?.startsWith('/api/') ? 'api' : 'static',
      source: 'shared-analysis-platform',
      nodeVersion: process.version
    };
    
    // Add user context from session if available
    const originalException = hint.originalException as any;
    const originalRequest = originalException?.request || (hint as any).request;
    if (originalRequest?.session?.user) {
      event.user = {
        id: originalRequest.session.user.id?.toString(),
        username: originalRequest.session.user.username,
        email: originalRequest.session.user.username, // username is email format
        role: originalRequest.session.user.role
      };
    }
    
    // Enhanced error context for database errors
    const errorMessage = originalException?.message || '';
    const errorCode = originalException?.code || '';
    
    if (errorMessage.includes('database') || 
        errorMessage.includes('postgres') ||
        errorCode.startsWith('PG')) {
      event.tags.errorType = 'database';
      event.fingerprint = ['database-error', errorCode || 'unknown'];
    }
    
    // Enhanced error context for API integration errors
    if (errorMessage.includes('API') || 
        event.request?.url?.includes('/api/integrations')) {
      event.tags.errorType = 'api-integration';
      event.contexts = {
        ...event.contexts,
        integration: {
          url: event.request?.url,
          method: event.request?.method,
          statusCode: originalException?.statusCode
        }
      };
    }
    
    console.log('🔍 Sentry event being sent:', {
      message: event.message || event.exception?.values?.[0]?.value,
      level: event.level,
      environment: event.environment,
      tags: event.tags,
      user: event.user?.username
    });
    
    return event;
  }
});

import express, { type Request, Response, NextFunction } from "express";
import session from "express-session";
import ConnectPgSimple from "connect-pg-simple";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { initializeSampleData } from "./seedData";
import passport from "./auth";
import { config } from "./config/environment";

const PgSession = ConnectPgSimple(session);

const app = express();

// Trust proxy in production (important for secure cookies behind reverse proxy)
if (config.isProduction) {
  app.set('trust proxy', 1);
}

// Environment validation on startup
const envValidation = config.validateEnvironment();
if (!envValidation.valid) {
  console.warn('⚠️ Missing environment variables:', envValidation.missing);
  if (config.isProduction) {
    console.error('❌ Production deployment requires all environment variables');
  }
}

// CORS configuration using environment config
app.use((req, res, next) => {
  const origin = req.headers.origin;
  
  // Use environment config for CORS origin
  if (typeof config.cors.origin === 'function') {
    if (config.cors.origin(origin)) {
      res.header('Access-Control-Allow-Origin', origin || '*');
    }
  } else if (config.cors.origin === true) {
    res.header('Access-Control-Allow-Origin', origin || '*');
  }
  
  res.header('Access-Control-Allow-Credentials', config.cors.credentials.toString());
  res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  
  if (req.method === 'OPTIONS') {
    res.sendStatus(200);
  } else {
    next();
  }
});

app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Session configuration using environment config
app.use(session({
  store: new PgSession({
    conString: config.database.url,
    tableName: 'session'
  }),
  secret: config.session.secret,
  resave: false,
  saveUninitialized: false,
  name: config.session.name, // Use environment-specific session name
  cookie: {
    secure: config.session.secure,
    httpOnly: true,
    maxAge: 24 * 60 * 60 * 1000, // 24 hours
    sameSite: config.session.sameSite,
    // Force new session cookie on domain/path
    domain: undefined, // Let browser handle domain
    path: '/'
  }
}));

// Passport middleware
app.use(passport.initialize());
app.use(passport.session());

// Add cache control headers for auth endpoints
app.use((req, res, next) => {
  if (req.path.startsWith('/api/auth/') || req.path === '/api/auth/me') {
    res.set({
      'Cache-Control': 'no-store, no-cache, must-revalidate, private',
      'Pragma': 'no-cache',
      'Expires': '0'
    });
  }
  next();
});

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined = undefined;

  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };

  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) {
        logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      }

      if (logLine.length > 80) {
        logLine = logLine.slice(0, 79) + "…";
      }

      log(logLine);
    }
  });

  next();
});

(async () => {
  // Initialize sample data for demonstration (development only)
  // Multiple layers of error handling to prevent deployment crashes
  try {
    console.log('🚀 Starting sample data initialization check...');
    await initializeSampleData();
    console.log('✅ Sample data initialization completed successfully');
  } catch (error: any) {
    console.error('❌ Sample data initialization failed, continuing with startup:', error?.message || error);
    console.error('❌ Stack trace:', error?.stack);
    
    // Log additional context for debugging
    console.log('🔍 Environment context:', {
      NODE_ENV: process.env.NODE_ENV,
      DATABASE_URL_EXISTS: !!process.env.DATABASE_URL,
      REPLIT_DEPLOYMENT: process.env.REPLIT_DEPLOYMENT,
      REPLIT_ENVIRONMENT: process.env.REPLIT_ENVIRONMENT
    });
    
    // Ensure app startup continues regardless of sample data issues
    // This is critical for production deployments - the app must start!
  }
  
  // Initialize production logging
  const { logger } = await import('./services/productionLogger');
  const { enhancedRequestLogger } = await import('./middleware/loggingMiddleware');
  
  // Add comprehensive request logging
  app.use(enhancedRequestLogger);
  
  logger.info('Application starting', {
    nodeEnv: process.env.NODE_ENV,
    port: config.port,
    timestamp: new Date().toISOString()
  });

  const server = await registerRoutes(app);

  // Initialize WebSocket service
  try {
    const { registerWebSocketHandlers } = await import('./services/websocketService');
    registerWebSocketHandlers(server);
    logger.info('WebSocket service initialized successfully');
  } catch (error) {
    logger.error('Failed to initialize WebSocket service', error instanceof Error ? error : new Error(String(error)));
  }

  // Initialize sync scheduler
  try {
    const { globalSyncScheduler } = await import('./services/syncScheduler');
    console.log('⏰ Sync scheduler initialized successfully');
    console.log('📅 Scheduled sync intervals are now active');
  } catch (error) {
    console.error('❌ Failed to initialize sync scheduler:', error);
    console.error(error);
  }

  // Initialize simple automation for TradieVA Strategy Session processing
  try {
    const { default: SimpleAutomationService } = await import('./services/simpleAutomation');
    const automation = SimpleAutomationService.getInstance();
    console.log('🤖 Simple Automation Service initialized successfully');
    console.log('📊 Automatic TradieVA session processing is now active');
    
    // Process any existing TradieVA sessions on startup
    setTimeout(() => {
      automation.processExistingTranscripts();
    }, 5000); // Delay to allow system to fully initialize
  } catch (error) {
    console.error('❌ Failed to initialize automation:', error);
  }

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // Add Sentry middleware for request tracking
  app.use((req, res, next) => {
    Sentry.setTag("route", req.path);
    Sentry.setContext("request", {
      method: req.method,
      url: req.url,
      userAgent: req.get('User-Agent')
    });
    next();
  });
  
  // Use enhanced error handling AFTER setting up frontend routes
  const { errorHandler, notFoundHandler } = await import('./middleware/errorHandler');
  
  // 404 handler for undefined routes (only for API routes)
  app.use('/api/*', notFoundHandler);
  
  // Add Sentry error capture middleware BEFORE our custom error handler
  app.use((err: any, req: any, res: any, next: any) => {
    Sentry.captureException(err);
    next(err);
  });
  
  // Global error handler
  app.use(errorHandler);

  // Use environment config for port
  const port = config.port;
  server.listen({
    port,
    host: "0.0.0.0",
    reusePort: true,
  }, () => {
    log(`serving on port ${port}`);
  });
})();
