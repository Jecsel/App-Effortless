# Production Deployment Verification Checklist

## Database Configuration ✅

### Current Configuration (August 2025)
- **Development Database**: Used in both development AND production environments
- **Reason**: Production database has incomplete configuration data causing 401 errors
- **Implementation**: `server/config/environment.ts` configured to use development database in production

### Database Connection Points
1. **server/db.ts** ✅
   - Uses `config.database.url` from environment configuration
   - Properly configured to use development database in production

2. **drizzle.config.ts** ⚠️
   - Still uses `process.env.DATABASE_URL` directly
   - Should be updated to use environment configuration

### Required Environment Variables
- `DATABASE_URL` or `DATABASE_URL_DEV` - Development database connection string
- `SESSION_SECRET` - Required for production sessions
- `MAILTRAP_PRODUCTION_API_TOKEN` - For email sending (currently hardcoded)

## Authentication & Session Configuration

### Session Configuration
- **Session Names**: Different for production vs development
  - Production: `zoom-analytics-prod`
  - Development: `zoom-analytics-dev`
- **Security**: Configured for Replit's HTTPS termination
- **Storage**: Using PostgreSQL session store

### Critical Authentication Routes
1. `/api/auth/login` - User login
2. `/api/auth/register` - User registration
3. `/api/auth/me` - Get current user
4. `/api/auth/logout` - User logout

### Admin-Only Routes (Requires specific username)
- `/api/auth/zoom/disconnect` - Admin: effortless@processperfect.com.au
- `/api/zoom/secrets-status` - Admin: effortless@processperfect.com.au
- `/api/account/users` - Admin: effortless@processperfect.com.au
- `/api/account/recordings/sync` - Admin: effortless@processperfect.com.au

## Pre-Deployment Steps

### 1. Environment Variables
Ensure these are set in Replit Secrets:
- [ ] `DATABASE_URL` or `DATABASE_URL_DEV` (development database)
- [ ] `SESSION_SECRET` (required for production)
- [ ] `MAILTRAP_PRODUCTION_API_TOKEN` (for email sending)

### 2. Database Verification
```bash
# Test database connection
node -e "console.log(process.env.DATABASE_URL || process.env.DATABASE_URL_DEV)"
```

### 3. Authentication Test
After deployment, test:
1. Login with existing credentials
2. Verify session persistence
3. Test protected routes

### 4. Known Issues to Monitor
- Zoom API rate limiting (429 errors) - Normal behavior
- WebSocket connections for real-time updates
- Session handling across domain changes

## Post-Deployment Verification

### 1. Health Check
- Visit `/api/health` endpoint
- Check application logs for startup errors

### 2. Authentication Flow
- Test login/logout functionality
- Verify sessions persist correctly
- Check protected routes return proper 401/403 errors

### 3. Database Connectivity
- Verify meetings and analyses load
- Check sync operations work
- Test email sending functionality

## Emergency Rollback Plan

If production has issues:
1. Check application logs for database connection errors
2. Verify environment variables are set correctly
3. Ensure development database is accessible from production
4. If needed, update `DATABASE_URL` to point to development database

## Contact for Issues
- Database configuration issues: Check `server/config/environment.ts`
- Session problems: Check `server/index.ts` session configuration
- Authentication errors: Check `server/auth.ts` and user data in database