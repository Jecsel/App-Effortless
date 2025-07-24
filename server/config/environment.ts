// Production environment configuration
export const config = {
  // Environment detection
  isDevelopment: process.env.NODE_ENV === 'development',
  isProduction: process.env.NODE_ENV === 'production' || 
                 !!process.env.REPLIT_DEPLOYMENT || 
                 !!process.env.REPLIT_ENVIRONMENT,
  
  // Database configuration
  database: {
    url: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production'
  },
  
  // Session configuration
  session: {
    secret: process.env.SESSION_SECRET || (() => {
      if (process.env.NODE_ENV === 'production') {
        throw new Error('SESSION_SECRET is required in production');
      }
      return 'dev-secret-key';
    })(),
    secure: process.env.NODE_ENV === 'production',
    sameSite: process.env.NODE_ENV === 'production' ? 'strict' as const : 'lax' as const
  },
  
  // CORS configuration
  cors: {
    origin: process.env.NODE_ENV === 'production' ? 
      (origin: string | undefined) => {
        // Allow same-origin requests and replit.app domains
        return !origin || 
               origin.includes('.replit.app') || 
               origin.includes('localhost');
      } : 
      true,
    credentials: true
  },
  
  // Port configuration
  port: parseInt(process.env.PORT || '5000', 10),
  
  // API keys validation
  requiredSecrets: [
    'DATABASE_URL',
    'ZOOM_ACCOUNT_ID', 
    'ZOOM_CLIENT_ID',
    'ZOOM_CLIENT_SECRET',
    'GHL_ACCESS_TOKEN',
    'ANTHROPIC_API_KEY'
  ] as const,
  
  // Validate required environment variables
  validateEnvironment(): { valid: boolean; missing: string[] } {
    const missing: string[] = [];
    
    for (const secret of this.requiredSecrets) {
      if (!process.env[secret]) {
        missing.push(secret);
      }
    }
    
    // SESSION_SECRET is only required in production
    if (this.isProduction && !process.env.SESSION_SECRET) {
      missing.push('SESSION_SECRET');
    }
    
    return {
      valid: missing.length === 0,
      missing
    };
  }
};