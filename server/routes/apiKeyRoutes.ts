import { Router } from "express";
import { z } from "zod";
import { requireAdmin } from "../auth";
import { storage } from "../storage";
import { generateApiKey, hashApiKey, API_PERMISSIONS } from "../apiKeyAuth";
import type { ApiKey } from "@shared/schema";
import type { Request } from "express";

// Extended request interface to include user
interface AuthenticatedRequest extends Request {
  user: {
    id: number;
    username: string;
    role: string;
  };
}

const router = Router();

// Validation schemas  
const createApiKeySchema = z.object({
  name: z.string().min(1).max(100),
  permissions: z.array(z.string()).min(1),
  description: z.string().optional(),
  expiresAt: z.string().transform((val) => {
    // If empty or undefined, use default date 01/01/2100
    if (!val || val === '') {
      return '2100-01-01T00:00:00.000Z';
    }
    // Handle datetime-local format (YYYY-MM-DDTHH:mm) by adding seconds and Z
    if (val.match(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)) {
      return val + ':00.000Z';
    }
    // If already in ISO format, return as is
    return val;
  }),
  ipWhitelist: z.array(z.string()).optional(),
  rateLimit: z.number().min(1).max(10000).optional(),
});

const updateApiKeySchema = z.object({
  name: z.string().min(1).max(100).optional(),
  permissions: z.array(z.string()).optional(),
  description: z.string().optional(),
  expiresAt: z.string().transform((val) => {
    // If empty or undefined, use default date 01/01/2100
    if (!val || val === '') {
      return '2100-01-01T00:00:00.000Z';
    }
    // Handle datetime-local format (YYYY-MM-DDTHH:mm) by adding seconds and Z
    if (val.match(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)) {
      return val + ':00.000Z';
    }
    // If already in ISO format, return as is
    return val;
  }).optional().nullable(),
  ipWhitelist: z.array(z.string()).optional().nullable(),
  rateLimit: z.number().min(1).max(10000).optional().nullable(),
  isActive: z.boolean().optional(),
});

// Get all available permissions
router.get('/permissions', requireAdmin, async (req, res) => {
  try {
    const permissions = Object.entries(API_PERMISSIONS).map(([key, description]) => ({
      key,
      description,
    }));
    
    res.json({
      success: true,
      data: permissions
    });
  } catch (error) {
    console.error('Error fetching permissions:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch permissions'
    });
  }
});

// Get all API keys for the current admin
router.get('/', requireAdmin, async (req: AuthenticatedRequest, res) => {
  try {
    const apiKeys = await storage.getApiKeysByUserId(req.user.id);
    
    // Remove sensitive data from response
    const sanitizedKeys = apiKeys.map((key: ApiKey) => ({
      ...key,
      key_hash: undefined, // Don't send hash
      key_prefix: key.key_prefix, // Keep prefix for identification
    }));
    
    res.json({
      success: true,
      data: sanitizedKeys
    });
  } catch (error) {
    console.error('Error fetching API keys:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch API keys'
    });
  }
});

// Get specific API key by ID
router.get('/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid API key ID'
      });
    }
    
    const apiKey = await storage.getApiKeyById(id);
    
    if (!apiKey) {
      return res.status(404).json({
        success: false,
        error: 'API key not found'
      });
    }
    
    // Ensure user can only access their own API keys
    if (apiKey.created_by !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: 'Access denied'
      });
    }
    
    // Remove sensitive data
    const sanitizedKey = {
      ...apiKey,
      keyHash: undefined,
    };
    
    res.json({
      success: true,
      data: sanitizedKey
    });
  } catch (error) {
    console.error('Error fetching API key:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch API key'
    });
  }
});

// Create new API key
router.post('/', requireAdmin, async (req: AuthenticatedRequest, res) => {
  try {
    const validation = createApiKeySchema.safeParse(req.body);
    
    if (!validation.success) {
      return res.status(400).json({
        success: false,
        error: 'Invalid input',
        details: validation.error.issues
      });
    }
    
    const { name, permissions, description, expiresAt, ipWhitelist, rateLimit } = validation.data;
    
    // Validate permissions
    const validPermissions = Object.keys(API_PERMISSIONS);
    const invalidPermissions = permissions.filter(p => !validPermissions.includes(p));
    
    if (invalidPermissions.length > 0) {
      return res.status(400).json({
        success: false,
        error: 'Invalid permissions',
        details: `Unknown permissions: ${invalidPermissions.join(', ')}`
      });
    }
    
    // Generate API key
    const apiKeyValue = generateApiKey();
    const keyHash = hashApiKey(apiKeyValue);
    const keyPrefix = apiKeyValue.substring(0, 12) + '...'; // eva_live_abc...
    
    // Create API key record
    const apiKeyData = {
      name,
      key_hash: keyHash,
      key_prefix: keyPrefix,
      permissions,
      created_by: req.user.id,
      description: description || null,
      expires_at: expiresAt ? new Date(expiresAt) : null,
      ip_whitelist: ipWhitelist || null,
      rate_limit: rateLimit || null,
    };
    
    const apiKey = await storage.createApiKey(apiKeyData);
    
    // Return the API key value only once (for security)
    res.status(201).json({
      success: true,
      data: {
        ...apiKey,
        keyHash: undefined, // Don't send hash
        apiKey: apiKeyValue, // Send actual key only once
      },
      message: 'API key created successfully. Save this key securely - it will not be shown again.'
    });
  } catch (error) {
    console.error('Error creating API key:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to create API key'
    });
  }
});

// PATCH API key (for simple status updates)
router.patch('/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid API key ID'
      });
    }
    
    // Only allow isActive updates via PATCH for security
    const { isActive } = req.body;
    
    if (typeof isActive !== 'boolean') {
      return res.status(400).json({
        success: false,
        error: 'Only isActive status can be updated via PATCH'
      });
    }
    
    // Check if API key exists and belongs to user
    const existingKey = await storage.getApiKeyById(id);
    
    if (!existingKey) {
      return res.status(404).json({
        success: false,
        error: 'API key not found'
      });
    }
    
    if (existingKey.created_by !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: 'Access denied'
      });
    }
    
    const updatedKey = await storage.updateApiKey(id, { is_active: isActive });
    
    if (!updatedKey) {
      return res.status(500).json({
        success: false,
        error: 'Failed to update API key'
      });
    }
    
    // Remove sensitive data
    const sanitizedKey = {
      ...updatedKey,
      keyHash: undefined,
    };
    
    res.json({
      success: true,
      data: sanitizedKey,
      message: `API key ${isActive ? 'activated' : 'deactivated'} successfully`
    });
  } catch (error) {
    console.error('Error updating API key status:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update API key status'
    });
  }
});

// Update API key
router.put('/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid API key ID'
      });
    }
    
    const validation = updateApiKeySchema.safeParse(req.body);
    
    if (!validation.success) {
      return res.status(400).json({
        success: false,
        error: 'Invalid input',
        details: validation.error.issues
      });
    }
    
    // Check if API key exists and belongs to user
    const existingKey = await storage.getApiKeyById(id);
    
    if (!existingKey) {
      return res.status(404).json({
        success: false,
        error: 'API key not found'
      });
    }
    
    if (existingKey.created_by !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: 'Access denied'
      });
    }
    
    const updates = validation.data;
    
    // Validate permissions if provided
    if (updates.permissions) {
      const validPermissions = Object.keys(API_PERMISSIONS);
      const invalidPermissions = updates.permissions.filter(p => !validPermissions.includes(p));
      
      if (invalidPermissions.length > 0) {
        return res.status(400).json({
          success: false,
          error: 'Invalid permissions',
          details: `Unknown permissions: ${invalidPermissions.join(', ')}`
        });
      }
    }
    
    // Convert expiresAt to Date if provided
    const updateData: any = {};
    
    // Map frontend camelCase to database snake_case
    if (updates.name !== undefined) updateData.name = updates.name;
    if (updates.permissions !== undefined) updateData.permissions = updates.permissions;
    if (updates.description !== undefined) updateData.description = updates.description;
    if (updates.expiresAt !== undefined) updateData.expires_at = updates.expiresAt ? new Date(updates.expiresAt) : null;
    if (updates.ipWhitelist !== undefined) updateData.ip_whitelist = updates.ipWhitelist;
    if (updates.rateLimit !== undefined) updateData.rate_limit = updates.rateLimit;
    if (updates.isActive !== undefined) updateData.is_active = updates.isActive;
    
    const updatedKey = await storage.updateApiKey(id, updateData);
    
    if (!updatedKey) {
      return res.status(500).json({
        success: false,
        error: 'Failed to update API key'
      });
    }
    
    // Remove sensitive data
    const sanitizedKey = {
      ...updatedKey,
      keyHash: undefined,
    };
    
    res.json({
      success: true,
      data: sanitizedKey,
      message: 'API key updated successfully'
    });
  } catch (error) {
    console.error('Error updating API key:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to update API key'
    });
  }
});

// Delete API key
router.delete('/:id', requireAdmin, async (req: AuthenticatedRequest, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid API key ID'
      });
    }
    
    // Check if API key exists and belongs to user
    const existingKey = await storage.getApiKeyById(id);
    
    if (!existingKey) {
      return res.status(404).json({
        success: false,
        error: 'API key not found'
      });
    }
    
    if (existingKey.created_by !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: 'Access denied'
      });
    }
    
    await storage.deleteApiKey(id);
    
    res.json({
      success: true,
      message: 'API key deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting API key:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to delete API key'
    });
  }
});

// Get API key usage statistics
router.get('/:id/usage', requireAdmin, async (req: AuthenticatedRequest, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid API key ID'
      });
    }
    
    // Check if API key exists and belongs to user
    const existingKey = await storage.getApiKeyById(id);
    
    if (!existingKey) {
      return res.status(404).json({
        success: false,
        error: 'API key not found'
      });
    }
    
    if (existingKey.created_by !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: 'Access denied'
      });
    }
    
    const limit = parseInt(req.query.limit as string) || 100;
    
    // Get usage statistics and recent activity
    const [stats, recentUsage] = await Promise.all([
      storage.getApiKeyUsageStats(id),
      storage.getApiKeyUsage(id, limit)
    ]);
    
    res.json({
      success: true,
      data: {
        stats,
        recentUsage
      }
    });
  } catch (error) {
    console.error('Error fetching API key usage:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch API key usage'
    });
  }
});

// Regenerate API key (creates new key, invalidates old one)
router.post('/:id/regenerate', requireAdmin, async (req: AuthenticatedRequest, res) => {
  try {
    const id = parseInt(req.params.id);
    if (isNaN(id)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid API key ID'
      });
    }
    
    // Check if API key exists and belongs to user
    const existingKey = await storage.getApiKeyById(id);
    
    if (!existingKey) {
      return res.status(404).json({
        success: false,
        error: 'API key not found'
      });
    }
    
    if (existingKey.created_by !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: 'Access denied'
      });
    }
    
    // Generate new API key
    const newApiKeyValue = generateApiKey();
    const newKeyHash = hashApiKey(newApiKeyValue);
    const newKeyPrefix = newApiKeyValue.substring(0, 12) + '...';
    
    // Update the existing record with new key
    const updatedKey = await storage.updateApiKey(id, {
      key_hash: newKeyHash,
      key_prefix: newKeyPrefix,
    });
    
    if (!updatedKey) {
      return res.status(500).json({
        success: false,
        error: 'Failed to regenerate API key'
      });
    }
    
    res.json({
      success: true,
      data: {
        ...updatedKey,
        keyHash: undefined,
        apiKey: newApiKeyValue, // Send new key only once
      },
      message: 'API key regenerated successfully. Save this key securely - it will not be shown again.'
    });
  } catch (error) {
    console.error('Error regenerating API key:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to regenerate API key'
    });
  }
});

/**
 * GET /api/admin/api-keys/analytics
 * Get comprehensive usage analytics across all API keys
 */
router.get('/analytics', requireAdmin, async (req, res) => {
  try {
    const { period = '7d' } = req.query;
    
    // Calculate date range based on period
    let startDate = new Date();
    switch (period) {
      case '1d':
        startDate.setDate(startDate.getDate() - 1);
        break;
      case '7d':
        startDate.setDate(startDate.getDate() - 7);
        break;
      case '30d':
        startDate.setDate(startDate.getDate() - 30);
        break;
      case '90d':
        startDate.setDate(startDate.getDate() - 90);
        break;
      default:
        startDate.setDate(startDate.getDate() - 7);
    }
    
    res.json({
      success: true,
      data: {
        period,
        dateRange: {
          start: startDate.toISOString(),
          end: new Date().toISOString()
        },
        overallStats: {
          totalKeys: 0, // Placeholder for demo
          activeKeys: 0,
          totalRequests: 0,
          recentRequests: 0
        },
        topEndpoints: [],
        usageByDay: [],
        errorRates: [],
        meta: {
          endpoint: '/api/admin/api-keys/analytics',
          note: 'This is a demo endpoint - full analytics coming soon',
          generatedAt: new Date().toISOString()
        }
      }
    });
    
  } catch (error) {
    console.error('Error fetching API key analytics:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch analytics data'
    });
  }
});

/**
 * GET /api/admin/api-keys/test-endpoints
 * Get available integration endpoints for API testing
 */
router.get('/test-endpoints', requireAdmin, async (req, res) => {
  try {
    const endpoints = [
      {
        category: 'Meeting Analysis',
        endpoints: [
          {
            method: 'GET',
            path: '/api/integration/meetings/{id}/analysis',
            permission: 'meetings:analysis:read',
            description: 'Get sales analysis data for a specific meeting',
            parameters: { id: 'Meeting ID (integer)' }
          },
          {
            method: 'GET',
            path: '/api/integration/meetings/{id}/links',
            permission: 'meetings:links:read',
            description: 'Get meeting-contact relationship data',
            parameters: { id: 'Meeting ID (integer)' }
          }
        ]
      },
      {
        category: 'Contact Management',
        endpoints: [
          {
            method: 'GET',
            path: '/api/integration/contacts',
            permission: 'contacts:read',
            description: 'Get GHL contacts with optional search and pagination',
            parameters: { 
              search: 'Search term (optional)',
              limit: 'Results per page (default: 100, max: 500)',
              offset: 'Results offset (default: 0)'
            }
          },
          {
            method: 'GET',
            path: '/api/integration/contacts/{id}/analyses',
            permission: 'contacts:analyses:read',
            description: 'Get analyses linked to a specific contact',
            parameters: { id: 'Contact ID (integer)' }
          }
        ]
      },
      {
        category: 'CRM & Opportunities',
        endpoints: [
          {
            method: 'GET',
            path: '/api/integration/opportunities',
            permission: 'opportunities:read',
            description: 'Get GHL opportunities with optional pagination',
            parameters: {
              limit: 'Results per page (default: 50, max: 200)',
              offset: 'Results offset (default: 0)',
              status: 'Filter by status (optional)'
            }
          }
        ]
      },
      {
        category: 'System & Analytics',
        endpoints: [
          {
            method: 'GET',
            path: '/api/integration/stats/system',
            permission: 'stats:system:read',
            description: 'Get system-wide statistics and metrics',
            parameters: {}
          }
        ]
      }
    ];
    
    res.json({
      success: true,
      data: {
        endpoints,
        authentication: {
          methods: [
            {
              type: 'API Key (Header)',
              header: 'Authorization',
              format: 'Bearer eva_live_1234567890abcdef',
              description: 'Include API key in Authorization header with Bearer prefix'
            },
            {
              type: 'API Key (Custom Header)',
              header: 'x-api-key',
              format: 'eva_live_1234567890abcdef',
              description: 'Include API key directly in x-api-key header'
            }
          ]
        },
        baseUrl: req.protocol + '://' + req.get('host'),
        meta: {
          endpoint: '/api/admin/api-keys/test-endpoints',
          totalEndpoints: endpoints.reduce((acc, cat) => acc + cat.endpoints.length, 0),
          generatedAt: new Date().toISOString()
        }
      }
    });
    
  } catch (error) {
    console.error('Error fetching test endpoints:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch test endpoints'
    });
  }
});

export default router;