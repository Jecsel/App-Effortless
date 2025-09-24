// Production environment configuration
export const config = {
  // Environment detection
  isDevelopment: process.env.NODE_ENV === "development",
  isProduction:
    process.env.NODE_ENV === "production" ||
    !!process.env.REPLIT_DEPLOYMENT ||
    !!process.env.REPLIT_ENVIRONMENT,

  // Database configuration - properly separated production and development databases
  database: {
    url: (() => {
      const isProduction =
        process.env.NODE_ENV === "production" ||
        !!process.env.REPLIT_DEPLOYMENT ||
        !!process.env.REPLIT_ENVIRONMENT;

      // Proper database separation: Production uses production DB, Development uses dev DB
      if (isProduction) {
        // Production: use DATABASE_URL (production database)
        return process.env.DATABASE_URL;
      } else {
        // Development: use DATABASE_URL_DEV (development database) 
        return process.env.DATABASE_URL_DEV || process.env.DATABASE_URL;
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
    // Production needs DATABASE_URL, Development needs DATABASE_URL_DEV
    if (this.isProduction && !process.env.DATABASE_URL) {
      missing.push("DATABASE_URL");
    } else if (!this.isProduction && !process.env.DATABASE_URL_DEV && !process.env.DATABASE_URL) {
      missing.push("DATABASE_URL_DEV");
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
