import { Request, Response, NextFunction } from "express";
import { requireApiKey, type Permission, type ApiKeyRequest, hashApiKey } from "./apiKeyAuth";
import { requireAuth } from "./auth";
import { storage } from "./storage";

// Extended request interface that combines both auth types
export interface HybridAuthRequest extends ApiKeyRequest {
  user?: any;
  isApiKeyAuth?: boolean;
  isUserAuth?: boolean;
}

/**
 * Check if request has valid API key authentication
 */
async function checkApiKeyAuth(req: HybridAuthRequest, requiredPermission: Permission): Promise<boolean> {
  try {
    // Extract API key from headers
    const authHeader = req.headers.authorization;
    const apiKeyHeader = req.headers['x-api-key'] as string;
    
    let apiKeyValue: string | null = null;
    
    if (authHeader && authHeader.startsWith('Bearer ') && authHeader.substring(7).startsWith('eva_live_')) {
      apiKeyValue = authHeader.substring(7);
    } else if (apiKeyHeader && apiKeyHeader.startsWith('eva_live_')) {
      apiKeyValue = apiKeyHeader;
    }
    
    if (!apiKeyValue) {
      return false;
    }
    
    // Hash and lookup API key
    const keyHash = hashApiKey(apiKeyValue);
    const apiKey = await storage.getApiKeyByHash(keyHash);
    
    if (!apiKey || !apiKey.is_active) {
      return false;
    }
    
    // Check expiration
    if (apiKey.expires_at && new Date() > apiKey.expires_at) {
      return false;
    }
    
    // Check permissions
    const permissions = apiKey.permissions || [];
    const hasPermission = 
      permissions.includes(requiredPermission) ||
      permissions.includes('*') ||
      (permissions.includes('admin:*') && requiredPermission.startsWith('admin:')) ||
      permissions.includes(`${requiredPermission.split(':')[0]}:*`);
    
    if (!hasPermission) {
      return false;
    }
    
    // Attach API key info to request
    req.apiKey = apiKey;
    req.apiKeyId = apiKey.id;
    
    // Log API usage for analytics (async, non-blocking)
    setImmediate(async () => {
      try {
        await storage.createApiKeyUsage({
          apiKeyId: apiKey.id,
          endpoint: req.path,
          method: req.method,
          ipAddress: req.ip || req.headers['x-forwarded-for'] as string || null,
          userAgent: req.headers['user-agent'] || null,
          timestamp: new Date()
        });
        
        // Update last used timestamp
        await storage.updateApiKeyUsage(apiKey.id);
      } catch (error) {
        console.error('Failed to log API usage:', error);
      }
    });
    
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Check if request has valid user session authentication
 */
function checkUserAuth(req: HybridAuthRequest): boolean {
  try {
    // Check if user is authenticated via session
    return !!(req as any).isAuthenticated && (req as any).isAuthenticated() && (req as any).user;
  } catch (error) {
    return false;
  }
}

/**
 * Hybrid authentication middleware that accepts EITHER:
 * 1. Traditional user authentication (session-based)
 * 2. API key authentication with specific permission
 * 
 * This allows existing functionality to work unchanged while enabling API access
 */
export function requireAuthOrApiKey(requiredPermission: Permission) {
  return async (req: HybridAuthRequest, res: Response, next: NextFunction) => {
    try {
      // First try API key authentication
      const hasValidApiKey = await checkApiKeyAuth(req, requiredPermission);
      
      if (hasValidApiKey) {
        req.isApiKeyAuth = true;
        req.isUserAuth = false;
        return next();
      }
      
      // Then try user session authentication
      const hasValidSession = checkUserAuth(req);
      
      if (hasValidSession) {
        req.isApiKeyAuth = false;
        req.isUserAuth = true;
        req.user = (req as any).user;
        return next();
      }
      
      // Both authentication methods failed
      return res.status(401).json({
        error: 'Authentication required',
        message: 'Please authenticate with either a valid session or API key',
        supportedMethods: {
          session: 'Standard user login session',
          apiKey: `API key with '${requiredPermission}' permission in Authorization header (Bearer eva_live_...) or x-api-key header`
        }
      });
      
    } catch (error) {
      console.error('Hybrid authentication error:', error);
      return res.status(500).json({
        error: 'Authentication error',
        message: 'An error occurred during authentication'
      });
    }
  };
}

/**
 * More flexible version that accepts multiple permissions (OR logic)
 */
export function requireAuthOrAnyApiKeyPermission(...permissions: Permission[]) {
  return async (req: HybridAuthRequest, res: Response, next: NextFunction) => {
    try {
      // Try API key authentication with any of the required permissions
      for (const permission of permissions) {
        const hasValidApiKey = await checkApiKeyAuth(req, permission);
        
        if (hasValidApiKey) {
          req.isApiKeyAuth = true;
          req.isUserAuth = false;
          return next();
        }
      }
      
      // Try user session authentication
      const hasValidSession = checkUserAuth(req);
      
      if (hasValidSession) {
        req.isApiKeyAuth = false;
        req.isUserAuth = true;
        req.user = (req as any).user;
        return next();
      }
      
      // Both authentication methods failed
      return res.status(401).json({
        error: 'Authentication required',
        message: 'Please authenticate with either a valid session or API key',
        supportedApiKeyPermissions: permissions,
        supportedMethods: {
          session: 'Standard user login session',
          apiKey: `API key with any of these permissions: ${permissions.join(', ')}`
        }
      });
      
    } catch (error) {
      console.error('Hybrid authentication error:', error);
      return res.status(500).json({
        error: 'Authentication error',
        message: 'An error occurred during authentication'
      });
    }
  };
}