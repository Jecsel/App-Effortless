// Production environment configuration
export const config = {
  // Environment detection
  isDevelopment: process.env.NODE_ENV === "development",
  isProduction:
    process.env.NODE_ENV === "production" ||
    !!process.env.REPLIT_DEPLOYMENT ||
    !!process.env.REPLIT_ENVIRONMENT,

  // Database environment configuration
  // FORCE_DATABASE_ENV can be set to 'development' or 'production' to manually control which database is used
  // If not set, defaults to auto-detection based on deployment environment
  databaseEnv: (() => {
    const forceEnv = process.env.FORCE_DATABASE_ENV;
    
    if (forceEnv === 'development' || forceEnv === 'production') {
      console.log(`🔧 Database environment forced to: ${forceEnv}`);
      return forceEnv;
    }
    
    // Auto-detect based on deployment environment
    const isProduction =
      process.env.NODE_ENV === "production" ||
      !!process.env.REPLIT_DEPLOYMENT ||
      !!process.env.REPLIT_ENVIRONMENT;
    
    const detectedEnv = isProduction ? 'production' : 'development';
    console.log(`🔍 Database environment auto-detected: ${detectedEnv}`);
    return detectedEnv;
  })(),

  // Database configuration
  database: {
    url: (() => {
      const dbEnv = (() => {
        const forceEnv = process.env.FORCE_DATABASE_ENV;
        
        if (forceEnv === 'development' || forceEnv === 'production') {
          return forceEnv;
        }
        
        const isProduction =
          process.env.NODE_ENV === "production" ||
          !!process.env.REPLIT_DEPLOYMENT ||
          !!process.env.REPLIT_ENVIRONMENT;
        
        return isProduction ? 'production' : 'development';
      })();

      // Select database URL based on environment
      if (dbEnv === 'production') {
        // Production environment: use production database (DATABASE_URL)
        const dbUrl = process.env.DATABASE_URL || process.env.DATABASE_URL_DEV;
        console.log(`📊 Using production database${process.env.FORCE_DATABASE_ENV ? ' (forced)' : ''}`);
        return dbUrl;
      } else {
        // Development environment: use development database (DATABASE_URL_DEV)
        const dbUrl = process.env.DATABASE_URL_DEV || process.env.DATABASE_URL;
        console.log(`🔧 Using development database${process.env.FORCE_DATABASE_ENV ? ' (forced)' : ''}`);
        return dbUrl;
      }
    })(),
    ssl: process.env.NODE_ENV === "production",
  },

  // Session configuration
  session: {
    secret:
      process.env.SESSION_SECRET ||
      (() => {
        if (process.env.NODE_ENV === "production") {
          throw new Error("SESSION_SECRET is required in production");
        }
        return "dev-secret-key";
      })(),
    // In Replit, internal requests are HTTP but external are HTTPS
    // So we need to handle this properly for production
    secure: false, // Always false because Replit handles HTTPS termination
    sameSite: "lax" as const, // Use lax for better compatibility
    // Add session name with environment context to prevent session conflicts
    // Use different session names for production and development environments
    // This prevents session collision when both environments share the same database
    name: (() => {
      const isProduction =
        process.env.NODE_ENV === "production" ||
        !!process.env.REPLIT_DEPLOYMENT ||
        !!process.env.REPLIT_ENVIRONMENT;
      
      // Use environment-specific session names to prevent conflicts
      return isProduction ? 'zoom-analytics-prod' : 'zoom-analytics-dev';
    })(),
  },

  // CORS configuration
  cors: {
    origin:
      process.env.NODE_ENV === "production"
        ? (origin: string | undefined) => {
            // Allow same-origin requests and replit.app domains
            return (
              !origin ||
              origin.includes(".replit.app") ||
              origin.includes("localhost")
            );
          }
        : true,
    credentials: true,
  },

  // Port configuration
  port: parseInt(process.env.PORT || "5000", 10),

  // API keys validation - flexible database URLs
  requiredSecrets: [
    "ZOOM_ACCOUNT_ID",
    "ZOOM_CLIENT_ID",
    "ZOOM_CLIENT_SECRET",
    "GHL_ACCESS_TOKEN",
    "ANTHROPIC_API_KEY",
  ] as const,

  // Validate required environment variables
  validateEnvironment(): { valid: boolean; missing: string[] } {
    const missing: string[] = [];

    for (const secret of this.requiredSecrets) {
      if (!process.env[secret]) {
        missing.push(secret);
      }
    }

    // Validate database URL based on environment
    // Since production now uses development database, both need DEV URL
    if (!process.env.DATABASE_URL_DEV && !process.env.DATABASE_URL) {
      missing.push("DATABASE_URL_DEV or DATABASE_URL");
    }
    
    // SESSION_SECRET is only required in production
    if (this.isProduction && !process.env.SESSION_SECRET) {
      missing.push("SESSION_SECRET");
    }

    return {
      valid: missing.length === 0,
      missing,
    };
  },
};
