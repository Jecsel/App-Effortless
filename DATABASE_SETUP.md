# Database Setup Guide

## Overview

The application now supports separate database configurations for development and production environments. This allows you to:

- Use different databases for development and production
- Keep development data separate from production data
- Test schema changes safely in development
- Maintain database isolation between environments

## Environment Variables

The application uses the following priority order for database URLs:

### Development Environment
1. `DATABASE_URL_DEV` (preferred)
2. `DATABASE_URL` (fallback)

### Production Environment
1. `DATABASE_URL_PROD` (preferred)
2. `DATABASE_URL` (fallback)

## Setup Instructions

### Option 1: Use Separate Database URLs (Recommended)

1. **For Development**: Set `DATABASE_URL_DEV` to your development database
   ```bash
   DATABASE_URL_DEV=postgresql://user:password@dev-host:5432/dev_database
   ```

2. **For Production**: Set `DATABASE_URL_PROD` to your production database
   ```bash
   DATABASE_URL_PROD=postgresql://user:password@prod-host:5432/prod_database
   ```

### Option 2: Use Single Database URL (Legacy)

If you only set `DATABASE_URL`, both environments will use the same database:
```bash
DATABASE_URL=postgresql://user:password@host:5432/database
```

## Database Schema Management

### Push Schema to Development
```bash
NODE_ENV=development npm run db:push
```

### Push Schema to Production
```bash
NODE_ENV=production npm run db:push
```

### Default Push (uses current NODE_ENV)
```bash
npm run db:push
```

## Environment Detection

The application automatically detects the environment using:

- `NODE_ENV=production`
- `REPLIT_DEPLOYMENT` environment variable (for Replit deployments)
- `REPLIT_ENVIRONMENT` environment variable

## Validation

The application will validate that appropriate database URLs are available:

- **Development**: Requires `DATABASE_URL_DEV` OR `DATABASE_URL`
- **Production**: Requires `DATABASE_URL_PROD` OR `DATABASE_URL`

If neither is available, the application will fail to start with a clear error message indicating which environment variable is missing.

## Migration Guide

If you're currently using a single `DATABASE_URL` and want to separate environments:

1. Create a new database for development (or production)
2. Set the appropriate environment variable:
   - `DATABASE_URL_DEV` for development database
   - `DATABASE_URL_PROD` for production database
3. Run schema push for the new environment:
   ```bash
   NODE_ENV=development npm run db:push  # for dev
   NODE_ENV=production npm run db:push   # for prod
   ```
4. Test the application in both environments

## Troubleshooting

### Missing Database URL Error
If you see an error like "DATABASE_URL_DEV or DATABASE_URL required for development":

1. Check your environment variables are set correctly
2. Ensure you're using the right variable name (`DATABASE_URL_DEV` vs `DATABASE_URL_PROD`)
3. Verify the database URL format is correct

### Connection Issues
If the application can't connect to the database:

1. Verify the database server is running
2. Check the connection string format
3. Ensure network access between application and database
4. Verify database credentials are correct

## Benefits

- **Data Isolation**: Development changes don't affect production data
- **Safe Testing**: Test schema migrations and data changes safely
- **Environment Parity**: Maintain consistent database structures across environments
- **Flexible Deployment**: Easy to configure different database providers per environment