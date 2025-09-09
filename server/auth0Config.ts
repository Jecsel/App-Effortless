import { auth, requiresAuth } from 'express-openid-connect';
import { storage } from './storage';
import type { Request, Response, NextFunction } from 'express';

// Auth0 configuration
export const auth0Config = {
  authRequired: false,
  auth0Logout: true,
  secret: process.env.AUTH0_CLIENT_SECRET || 'fallback-secret-for-dev',
  baseURL: process.env.AUTH0_CALLBACK_URL ? 
    process.env.AUTH0_CALLBACK_URL.replace('/callback', '') : 
    'http://localhost:5000',
  clientID: process.env.AUTH0_CLIENT_ID || '',
  issuerBaseURL: process.env.AUTH0_DOMAIN ? `https://${process.env.AUTH0_DOMAIN}` : '',
  routes: {
    callback: '/callback',
    login: '/auth/login',
    logout: '/auth/logout',
    postLogoutRedirect: '/'
  }
};

// Middleware to sync Auth0 user with local database
export async function syncAuth0User(req: Request & { oidc?: any }, res: Response, next: NextFunction) {
  try {
    if (req.oidc && req.oidc.isAuthenticated()) {
      const auth0User = req.oidc.user;
      
      // Check if user exists in local database
      let localUser = await storage.getUserByUsername(auth0User.email);
      
      if (!localUser) {
        // Create user in local database
        localUser = await storage.createUser({
          username: auth0User.email,
          password: 'auth0-managed' // Placeholder - password login disabled for Auth0 users
        });
      }
      
      // Attach user to request for compatibility with existing code
      (req as any).user = localUser;
      (req as any).isAuthenticated = () => true;
    } else {
      (req as any).isAuthenticated = () => false;
    }
    
    next();
  } catch (error) {
    console.error('Error syncing Auth0 user:', error);
    next(error);
  }
}

// Custom middleware to require authentication (compatible with existing code)
export function requireAuth0(req: Request & { oidc?: any }, res: Response, next: NextFunction) {
  if (req.oidc && req.oidc.isAuthenticated()) {
    return next();
  }
  res.status(401).json({ message: 'Authentication required' });
}