import { Request, Response } from 'express';
import { storage } from '../storage';
import { config } from '../config/environment';

export async function healthCheck(req: Request, res: Response) {
  const startTime = Date.now();
  
  try {
    // Check database connectivity
    const dbHealthy = await checkDatabaseHealth();
    
    // Check environment configuration
    const envValidation = config.validateEnvironment();
    
    // Check critical services
    const servicesHealth = await checkServices();
    
    const responseTime = Date.now() - startTime;
    
    const healthStatus = {
      status: dbHealthy && envValidation.valid ? 'healthy' : 'degraded',
      timestamp: new Date().toISOString(),
      responseTime: `${responseTime}ms`,
      database: {
        status: dbHealthy ? 'connected' : 'disconnected'
      },
      environment: {
        status: envValidation.valid ? 'valid' : 'missing_variables',
        missing: envValidation.missing
      },
      services: servicesHealth,
      version: process.env.npm_package_version || 'unknown'
    };
    
    const statusCode = healthStatus.status === 'healthy' ? 200 : 503;
    res.status(statusCode).json(healthStatus);
    
  } catch (error) {
    res.status(503).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      error: error instanceof Error ? error.message : 'Unknown error',
      responseTime: `${Date.now() - startTime}ms`
    });
  }
}

async function checkDatabaseHealth(): Promise<boolean> {
  try {
    // Try a simple database operation by checking if we can get user count
    const user = await storage.getUser(1);
    return true; // If no error thrown, database is accessible
  } catch (error) {
    console.error('Database health check failed:', error);
    return false;
  }
}

async function checkServices(): Promise<Record<string, string>> {
  const services: Record<string, string> = {};
  
  // Check if required API keys are present
  services.zoom = process.env.ZOOM_CLIENT_ID ? 'configured' : 'missing_credentials';
  services.ghl = process.env.GHL_ACCESS_TOKEN ? 'configured' : 'missing_credentials';
  services.anthropic = process.env.ANTHROPIC_API_KEY ? 'configured' : 'missing_credentials';
  
  return services;
}