import crypto from "crypto";
import { Request, Response, NextFunction } from "express";
import { storage } from "./storage";
import type { ApiKey, ApiKeyUsage } from "@shared/schema";

// Extended request interface to include API key info
export interface ApiKeyRequest extends Request {
  apiKey?: ApiKey;
  apiKeyId?: number;
  user?: any; // Keep existing user interface
}

// Permission definitions for fine-grained access control based on existing integration endpoints
export const API_PERMISSIONS = {
  // Sales Analysis & Meeting Data (GET /api/meetings/:id/sales-analysis)
  "meetings:analysis:read": "Read sales analysis data for meetings",
  "meetings:links:read": "Read meeting-contact relationship data",
  "meetings:metadata:read": "Read meeting metadata (title, date, participants)",
  
  // GHL Contact/Customer Data (GET /api/ghl/contacts, GET /api/ghl/customers/:id)
  "contacts:read": "Read GHL contact and customer information",
  "contacts:search": "Search through GHL contacts",
  "contacts:analyses:read": "Read analysis data linked to specific customers",
  "contacts:opportunities:read": "Read opportunities linked to specific customers",
  "contacts:meeting-counts:read": "Read meeting count statistics per contact",
  
  // GHL Opportunities Data (GET /api/ghl/opportunities)
  "opportunities:read": "Read GHL opportunity data and pipeline information",
  "opportunities:search": "Search through GHL opportunities",
  
  // Shared Analysis Access (GET /api/share-analysis/:token)
  "shared-analysis:read": "Access shared analysis data via share tokens",
  "shared-analysis:create": "Create shareable analysis links",
  
  // Interactive V2 Workflow Access (V2 API)
  "interactive-v2:workflow:read": "Read interactive V2 workflow data",
  "interactive-v2:workflow:write": "Create and modify interactive V2 workflows",
  "interactive-v2:workflow:share": "Create shareable V2 workflow tokens",
  "interactive-v2:workflow:delete": "Delete interactive V2 workflows",
  
  // System Analytics & Statistics (GET /api/ghl/matching-stats)
  "stats:matching:read": "Read matching statistics between meetings and contacts",
  "stats:system:read": "Read system-wide statistics and metrics",
  
  // Webhook Integration
  "webhooks:ghl:receive": "Receive GoHighLevel webhook notifications",
  "webhooks:zoom:receive": "Receive Zoom webhook notifications",
  
  // Real-time Data Access
  "sync:status:read": "Read synchronization status and progress",
  "sync:trigger": "Trigger manual data synchronization",
  
  // Legacy permissions for backward compatibility
  "meetings:read": "Read meeting data (legacy)",
  "analysis:read": "Read analysis data (legacy)",
  "ghl:read": "Read GHL data (legacy)",
  
  // Admin permissions
  "admin:api-keys": "Manage API keys",
  "admin:users": "Manage users",
  "admin:system": "System administration",
  
  // Wildcard permissions
  "admin:*": "Full admin access",
  "*": "Full access to all endpoints"
} as const;

export type Permission = keyof typeof API_PERMISSIONS;

// Rate limiting cache (in-memory for now, could be Redis in production)
const rateLimitCache = new Map<string, { count: number; resetTime: number }>();

// Generate secure API key with eva_live_ prefix
export function generateApiKey(): string {
  const randomBytes = crypto.randomBytes(32);
  const keyBase = randomBytes.toString('hex');
  return `eva_live_${keyBase}`;
}

// Hash API key for secure storage
export function hashApiKey(apiKey: string): string {
  return crypto.createHash('sha256').update(apiKey).digest('hex');
}

// Extract API key from request
function extractApiKey(req: Request): string | null {
  const authHeader = req.headers.authorization;
  
  // Check Authorization header: "Bearer eva_live_..."
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const key = authHeader.substring(7);
    if (key.startsWith('eva_live_')) {
      return key;
    }
  }
  
  // Check x-api-key header
  const apiKeyHeader = req.headers['x-api-key'] as string;
  if (apiKeyHeader && apiKeyHeader.startsWith('eva_live_')) {
    return apiKeyHeader;
  }
  
  return null;
}

// Check if API key has permission for endpoint
function hasPermission(apiKey: ApiKey, requiredPermission: Permission): boolean {
  const permissions = apiKey.permissions || [];
  
  // Check for exact permission match
  if (permissions.includes(requiredPermission)) {
    return true;
  }
  
  // Check for wildcard permissions
  if (permissions.includes('*')) {
    return true;
  }
  
  // Check for admin wildcard
  if (permissions.includes('admin:*') && requiredPermission.startsWith('admin:')) {
    return true;
  }
  
  // Check for category wildcards (e.g., "meetings:*" covers "meetings:read")
  const [category] = requiredPermission.split(':');
  if (permissions.includes(`${category}:*`)) {
    return true;
  }
  
  return false;
}

// Check rate limit for API key
function checkRateLimit(apiKey: ApiKey): boolean {
  if (!apiKey.rate_limit) {
    return true; // No rate limit configured
  }
  
  const now = Date.now();
  const windowMs = 60 * 1000; // 1 minute window
  const cacheKey = `rate_limit_${apiKey.id}`;
  
  const cached = rateLimitCache.get(cacheKey);
  
  if (!cached || now > cached.resetTime) {
    // Reset window
    rateLimitCache.set(cacheKey, { count: 1, resetTime: now + windowMs });
    return true;
  }
  
  if (cached.count >= apiKey.rate_limit) {
    return false; // Rate limit exceeded
  }
  
  cached.count++;
  return true;
}

// Log API key usage
async function logUsage(
  apiKeyId: number,
  req: Request,
  res: Response,
  responseTime: number,
  error?: string,
  responseStatus?: number
) {
  try {
    // Properly determine response status with fallback
    const finalResponseStatus = responseStatus || res.statusCode || 200;
    
    const usage = {
      api_key_id: apiKeyId,
      endpoint: req.path,
      method: req.method,
      user_agent: req.headers['user-agent'] || null,
      ip_address: req.ip || req.connection.remoteAddress || null,
      response_status: finalResponseStatus,
      response_time: responseTime,
      request_size: req.headers['content-length'] ? parseInt(req.headers['content-length']) : null,
      response_size: null, // Could be filled by response middleware
      error_message: error || null,
      metadata: JSON.parse(JSON.stringify({
        query: req.query,
        params: req.params,
        timestamp: new Date().toISOString()
      }))
    };
    
    // Log API key usage to database
    await storage.createApiKeyUsage(usage);
    
    // Update API key last used time and request count
    await storage.updateApiKeyUsage(apiKeyId);
  } catch (logError) {
    console.error('Failed to log API key usage:', logError);
  }
}

// Main API key authentication middleware
export function requireApiKey(requiredPermission: Permission) {
  return async (req: ApiKeyRequest, res: Response, next: NextFunction) => {
    const startTime = Date.now();
    
    try {
      const apiKeyValue = extractApiKey(req);
      
      if (!apiKeyValue) {
        await logUsage(0, req, res, Date.now() - startTime, 'No API key provided', 401);
        return res.status(401).json({ 
          error: 'API key required', 
          message: 'Please provide a valid API key in the Authorization header or x-api-key header' 
        });
      }
      
      // Hash the provided key to look up in database
      const keyHash = hashApiKey(apiKeyValue);
      const apiKey = await storage.getApiKeyByHash(keyHash);
      
      if (!apiKey) {
        await logUsage(0, req, res, Date.now() - startTime, 'Invalid API key', 401);
        return res.status(401).json({ 
          error: 'Invalid API key', 
          message: 'The provided API key is not valid' 
        });
      }
      
      // Check if API key is active
      if (!apiKey.is_active) {
        await logUsage(apiKey.id, req, res, Date.now() - startTime, 'Inactive API key', 401);
        return res.status(401).json({ 
          error: 'API key disabled', 
          message: 'This API key has been disabled' 
        });
      }
      
      // Check if API key has expired
      if (apiKey.expires_at && new Date() > apiKey.expires_at) {
        await logUsage(apiKey.id, req, res, Date.now() - startTime, 'Expired API key', 401);
        return res.status(401).json({ 
          error: 'API key expired', 
          message: 'This API key has expired' 
        });
      }
      
      // Check permissions
      if (!hasPermission(apiKey, requiredPermission)) {
        await logUsage(apiKey.id, req, res, Date.now() - startTime, `Missing permission: ${requiredPermission}`, 403);
        return res.status(403).json({ 
          error: 'Insufficient permissions', 
          message: `This API key does not have the required permission: ${requiredPermission}` 
        });
      }
      
      // Check rate limit
      if (!checkRateLimit(apiKey)) {
        await logUsage(apiKey.id, req, res, Date.now() - startTime, 'Rate limit exceeded', 429);
        return res.status(429).json({ 
          error: 'Rate limit exceeded', 
          message: `Rate limit of ${apiKey.rate_limit} requests per minute exceeded` 
        });
      }
      
      // Check IP whitelist if configured
      if (apiKey.ip_whitelist && apiKey.ip_whitelist.length > 0) {
        const clientIp = req.ip || req.connection.remoteAddress;
        if (!clientIp || !apiKey.ip_whitelist.includes(clientIp)) {
          await logUsage(apiKey.id, req, res, Date.now() - startTime, `IP not whitelisted: ${clientIp}`, 403);
          return res.status(403).json({ 
            error: 'IP not allowed', 
            message: 'Your IP address is not whitelisted for this API key' 
          });
        }
      }
      
      // Attach API key info to request
      req.apiKey = apiKey;
      req.apiKeyId = apiKey.id;
      
      // Log successful usage
      const originalSend = res.send;
      res.send = function(data) {
        const responseTime = Date.now() - startTime;
        logUsage(apiKey.id, req, res, responseTime, undefined, res.statusCode || 200).catch(console.error);
        return originalSend.call(this, data);
      };
      
      next();
      
    } catch (error) {
      console.error('API key authentication error:', error);
      const responseTime = Date.now() - startTime;
      await logUsage(0, req, res, responseTime, error instanceof Error ? error.message : 'Unknown error', 500);
      
      res.status(500).json({ 
        error: 'Authentication error', 
        message: 'An error occurred while validating the API key' 
      });
    }
  };
}

// Helper function to check multiple permissions (OR logic)
export function requireAnyPermission(...permissions: Permission[]) {
  return async (req: ApiKeyRequest, res: Response, next: NextFunction) => {
    const startTime = Date.now();
    
    try {
      const apiKeyValue = extractApiKey(req);
      
      if (!apiKeyValue) {
        await logUsage(0, req, res, Date.now() - startTime, 'No API key provided', 401);
        return res.status(401).json({ 
          error: 'API key required', 
          message: 'Please provide a valid API key' 
        });
      }
      
      const keyHash = hashApiKey(apiKeyValue);
      const apiKey = await storage.getApiKeyByHash(keyHash);
      
      // Check if API key is active
      if (!apiKey || !apiKey.is_active) {
        await logUsage(apiKey?.id || 0, req, res, Date.now() - startTime, 'Invalid or inactive API key', 401);
        return res.status(401).json({ error: 'Invalid API key' });
      }
      
      // Check if any of the required permissions are granted
      const hasAnyPermission = permissions.some(permission => 
        hasPermission(apiKey, permission)
      );
      
      if (!hasAnyPermission) {
        await logUsage(apiKey.id, req, res, Date.now() - startTime, `Missing permissions: ${permissions.join(', ')}`, 403);
        return res.status(403).json({ 
          error: 'Insufficient permissions', 
          message: `This API key needs at least one of these permissions: ${permissions.join(', ')}` 
        });
      }
      
      req.apiKey = apiKey;
      req.apiKeyId = apiKey.id;
      
      // Log successful usage
      const originalSend = res.send;
      res.send = function(data) {
        const responseTime = Date.now() - startTime;
        logUsage(apiKey.id, req, res, responseTime, undefined, res.statusCode || 200).catch(console.error);
        return originalSend.call(this, data);
      };
      
      next();
      
    } catch (error) {
      console.error('API key authentication error:', error);
      const responseTime = Date.now() - startTime;
      await logUsage(0, req, res, responseTime, error instanceof Error ? error.message : 'Unknown error', 500);
      
      res.status(500).json({ 
        error: 'Authentication error' 
      });
    }
  };
}