import { Request, Response, NextFunction } from 'express';
import { config } from '../config/environment';

export interface AppError extends Error {
  statusCode?: number;
  isOperational?: boolean;
}

// Enhanced error handler for production
export function errorHandler(
  err: AppError,
  req: Request,
  res: Response,
  next: NextFunction
) {
  const statusCode = err.statusCode || 500;
  
  // Log error details (always log in production for monitoring)
  console.error('Error occurred:', {
    message: err.message,
    stack: config.isDevelopment ? err.stack : undefined,
    url: req.url,
    method: req.method,
    timestamp: new Date().toISOString(),
    userAgent: req.headers['user-agent']
  });
  
  // Don't leak error details in production
  const message = config.isProduction && statusCode === 500 
    ? 'Internal server error' 
    : err.message;
  
  res.status(statusCode).json({
    error: message,
    ...(config.isDevelopment && { stack: err.stack })
  });
}

// Async error catcher
export function asyncHandler(fn: Function) {
  return (req: Request, res: Response, next: NextFunction) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

// 404 handler for API routes only
export function notFoundHandler(req: Request, res: Response) {
  // Only handle API routes as 404, let frontend handle other routes
  if (req.path.startsWith('/api/')) {
    res.status(404).json({
      error: 'API route not found',
      path: req.path
    });
  } else {
    // For non-API routes, let the frontend handle them
    res.status(200).sendFile('index.html', { root: 'dist/public' });
  }
}