// Load environment variables FIRST
import dotenv from 'dotenv';
dotenv.config();

// Initialize Sentry as early as possible
import * as Sentry from '@sentry/node';

Sentry.init({
  dsn: process.env.SENTRY_DSN || "https://2ea1ced379a6a065f63d141e9e56a68d@o4509869951942656.ingest.us.sentry.io/4509869970554880",
  environment: process.env.NODE_ENV || 'development',
  release: `APP.EVA@${process.env.npm_package_version || '1.0.0'}`,
  serverName: 'APP.EVA-Backend',
  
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
  
  // Add custom tags for better organization
  initialScope: {
    tags: {
      app: 'APP.EVA',
      component: 'backend',
      service: 'api',
      version: process.env.npm_package_version || '1.0.0'
    },
    level: 'info'
  },
  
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
      app: 'APP.EVA',
      component: event.request?.url?.startsWith('/api/') ? 'api' : 'static',
      source: 'APP.EVA-Backend',
      nodeVersion: process.version,
      endpoint: event.request?.url?.split('?')[0] // Clean endpoint without query params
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
    
    // Enhanced error context and categorization
    const errorMessage = originalException?.message || '';
    const errorCode = originalException?.code || '';
    
    // Database errors
    if (errorMessage.includes('database') || 
        errorMessage.includes('postgres') ||
        errorMessage.includes('drizzle') ||
        errorCode.startsWith('PG')) {
      event.tags.errorType = 'database';
      event.tags.errorCategory = 'infrastructure';
      event.fingerprint = ['database-error', errorCode || 'unknown'];
      event.level = 'error';
    }
    // Zoom API errors
    else if (errorMessage.includes('Zoom') || 
             event.request?.url?.includes('/api/zoom')) {
      event.tags.errorType = 'zoom-api';
      event.tags.errorCategory = 'integration';
      event.fingerprint = ['zoom-api', errorCode || event.request?.url || 'unknown'];
    }
    // GoHighLevel CRM errors
    else if (errorMessage.includes('GHL') || 
             errorMessage.includes('GoHighLevel') ||
             event.request?.url?.includes('/api/ghl')) {
      event.tags.errorType = 'ghl-api';
      event.tags.errorCategory = 'integration';
      event.fingerprint = ['ghl-api', errorCode || 'unknown'];
    }
    // AI Provider errors (Claude/OpenAI)
    else if (errorMessage.includes('Claude') || 
             errorMessage.includes('OpenAI') ||
             errorMessage.includes('AI provider')) {
      event.tags.errorType = 'ai-provider';
      event.tags.errorCategory = 'integration';
      event.tags.aiProvider = errorMessage.includes('Claude') ? 'claude' : 'openai';
      event.level = 'warning'; // AI errors are often transient
    }
    // Authentication/Authorization errors
    else if (errorMessage.includes('auth') || 
             errorMessage.includes('unauthorized') ||
             errorMessage.includes('forbidden') ||
             errorCode === '401' || errorCode === '403') {
      event.tags.errorType = 'authentication';
      event.tags.errorCategory = 'security';
      event.level = 'warning';
    }
    // Validation errors
    else if (errorMessage.includes('validation') || 
             errorMessage.includes('invalid') ||
             errorMessage.includes('required')) {
      event.tags.errorType = 'validation';
      event.tags.errorCategory = 'user-input';
      event.level = 'warning';
    }
    // Field analysis tracking (for shared workflow)
    else if (event.message?.includes('Field Analysis') || 
             event.message?.includes('Shared Analysis')) {
      event.tags.errorType = 'field-analysis';
      event.tags.errorCategory = 'monitoring';
      // Keep the original severity level
    }
    // General API errors
    else if (event.request?.url?.includes('/api/')) {
      event.tags.errorType = 'api-general';
      event.tags.errorCategory = 'api';
      event.contexts = {
        ...event.contexts,
        api_request: {
          url: event.request?.url,
          method: event.request?.method,
          statusCode: originalException?.statusCode,
          responseTime: originalException?.responseTime
        }
      };
    }
    
    // Log to console in development for debugging
    if (process.env.NODE_ENV === 'development') {
      console.log('📊 [APP.EVA] Sentry Event:', {
        message: event.message || event.exception?.values?.[0]?.value,
        level: event.level,
        environment: event.environment,
        errorType: event.tags?.errorType,
        errorCategory: event.tags?.errorCategory,
        user: event.user?.username
      });
    }
    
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
import { auth } from 'express-openid-connect';
import { auth0Config, syncAuth0User } from './auth0Config';
import { config } from "./config/environment";
import { clickSendService } from "./services/clickSendSmsService";

const PgSession = ConnectPgSimple(session);

const app = express();

// DEBUG: Add debugging IMMEDIATELY after creating Express app - OUTSIDE async function
app.use((req, res, next) => {
  const url = req.originalUrl || req.url;
  
  // Log ALL requests to see what's happening at the very beginning
  console.log('🐛 [IMMEDIATE DEBUG] Express app entry:', {
    originalUrl: req.originalUrl,
    url: req.url,
    method: req.method,
    timestamp: new Date().toISOString()
  });
  
  next();
});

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

// DEBUG: Add URL tracking middleware VERY EARLY - BEFORE any other middleware
app.use((req, res, next) => {
  const url = req.originalUrl || req.url;
  
  // Log ALL requests, not just V2, to see what's happening
  console.log('🐛 [EARLY DEBUG] ALL REQUESTS:', {
    originalUrl: req.originalUrl,
    url: req.url,
    method: req.method,
    path: req.path
  });
  
  next();
});

// DEBUG: Add URL tracking middleware BEFORE Auth0
app.use((req, res, next) => {
  const url = req.originalUrl || req.url;
  
  // Only log V2 routes for debugging
  if (url.startsWith('/interactive-v2/')) {
    console.log('🐛 [V2 DEBUG] BEFORE Auth0:', {
      originalUrl: req.originalUrl,
      url: req.url,
      method: req.method,
      headers: req.headers
    });
  }
  
  next();
});

// Add Auth0 authentication middleware - but skip for V2 routes
app.use((req, res, next) => {
  const url = req.originalUrl || req.url;
  
  // Skip Auth0 entirely for V2 public routes and shared analysis
  if (url.startsWith('/interactive-v2/') || 
      url.startsWith('/share/') || 
      (url.startsWith('/shared-analysis/') && !/^\/shared-analysis\/\d+$/.test(url))) {
    // Provide minimal auth context for these routes
    (req as any).isAuthenticated = () => false;
    
    // DEBUG: Log Auth0 bypass for V2 routes
    console.log('🐛 [V2 DEBUG] BYPASSING Auth0 for:', {
      originalUrl: req.originalUrl,
      url: req.url,
      method: req.method
    });
    
    return next();
  }
  
  // Apply Auth0 middleware for all other routes
  return auth(auth0Config)(req, res, next);
});

app.use((req, res, next) => {
  const url = req.originalUrl || req.url;
  
  // Skip syncAuth0User for V2 public routes
  if (url.startsWith('/interactive-v2/') || 
      url.startsWith('/share/') || 
      (url.startsWith('/shared-analysis/') && !/^\/shared-analysis\/\d+$/.test(url))) {
    return next();
  }
  
  // Apply syncAuth0User for all other routes
  return syncAuth0User(req, res, next);
});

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

  // Mount V2 Interactive Routes (completely independent from V1)
  try {
    const interactiveV2Routes = (await import('./routes/interactiveV2Routes')).default;
    app.use('/api/v2/interactive', interactiveV2Routes);
    console.log('🆕 V2 Interactive API routes mounted at /api/v2/interactive');
  } catch (error) {
    console.error('❌ Failed to mount V2 Interactive routes:', error);
  }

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

  // Add early API route middleware to prevent Vite catch-all from interfering
  app.use('/api/*', (req, res, next) => {
    // Log API requests for debugging
    console.log(`API Request: ${req.method} ${req.originalUrl}`);
    next();
  });

  // SOLUTION: Add specific handler for V2 routes BEFORE Vite setup
  // This prevents Vite's catch-all from intercepting V2 routes
  app.get('/interactive-v2/*', async (req, res) => {
    const url = req.originalUrl || req.url;
    
    console.log('🐛 [V2 FIX] Handling V2 route directly:', {
      originalUrl: req.originalUrl,
      url: req.url,
      method: req.method
    });

    try {
      // Serve the main index.html for V2 routes
      const path = await import('path');
      const fs = await import('fs');
      
      const clientTemplate = path.resolve(
        import.meta.dirname,
        "..",
        "client",
        "index.html"
      );

      let template = await fs.promises.readFile(clientTemplate, "utf-8");
      
      // If in development, transform through Vite
      if (app.get("env") === "development") {
        const { createViteServer } = await import("vite");
        const vite = await createViteServer({
          server: { middlewareMode: true },
          appType: "custom"
        });
        template = await vite.transformIndexHtml(url, template);
      }
      
      console.log('🐛 [V2 FIX] Successfully serving V2 HTML:', {
        url: url,
        htmlLength: template.length
      });
      
      res.status(200).set({ "Content-Type": "text/html" }).send(template);
    } catch (error) {
      console.error('❌ [V2 FIX] Error serving V2 route:', error);
      res.status(500).send('Error loading V2 page');
    }
  });

  // DEBUG: Add more debugging before Vite setup
  app.use((req, res, next) => {
    const url = req.originalUrl || req.url;
    
    // Only log V2 routes for debugging
    if (url.startsWith('/interactive-v2/')) {
      console.log('🐛 [V2 DEBUG] BEFORE Vite setup:', {
        originalUrl: req.originalUrl,
        url: req.url,
        method: req.method
      });
    }
    
    next();
  });

  // importantly only setup vite in development and after
  // setting up all the other routes so the catch-all route
  // doesn't interfere with the other routes
  if (app.get("env") === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  // DEBUG: Add debugging after Vite setup
  app.use((req, res, next) => {
    const url = req.originalUrl || req.url;
    
    // Only log V2 routes for debugging
    if (url.startsWith('/interactive-v2/')) {
      console.log('🐛 [V2 DEBUG] AFTER Vite setup:', {
        originalUrl: req.originalUrl,
        url: req.url,
        method: req.method
      });
    }
    
    next();
  });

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
