# Secure Admin User Setup

## Overview
This document provides instructions for securely creating admin users in production without hardcoded credentials.

## Security Fix Applied
**Issue Resolved**: Removed `production-admin-user-fix.sql` which contained hardcoded bcrypt hash for weak password "123123123"

**Solution**: Created secure admin user creation script using environment variables

## Secure Admin Creation Process

### Step 1: Set Environment Variables
1. Go to Replit Secrets (in your Replit project sidebar)
2. Add the following secrets:
   - `ADMIN_EMAIL`: Your admin email address
   - `ADMIN_PASSWORD`: A strong password (minimum 8 characters)

### Step 2: Run the Secure Script
```bash
tsx server/scripts/createAdminUser.ts
```

### Security Features
- ✅ No hardcoded passwords or hashes
- ✅ Uses environment variables from Replit Secrets
- ✅ Password strength validation (minimum 8 characters)
- ✅ Higher salt rounds (12) for admin accounts
- ✅ Prevents duplicate admin creation
- ✅ Secure bcrypt hashing with latest algorithms

### What Was Fixed
1. **Removed vulnerable file**: `production-admin-user-fix.sql`
2. **Eliminated hardcoded hash**: `$2b$10$//Aotun5le8NvAyTZFF5l.8v2hncNPK4Fg17dX6GhIvPMe2XFuW26`
3. **Eliminated weak password**: "123123123"
4. **Created secure alternative**: Environment variable-based script

### Best Practices Implemented
- Credentials stored in secure environment variables
- Strong password requirements
- No sensitive data in source control
- Proper error handling and validation
- Admin role assignment
- Audit logging for security operations

## Production Deployment
This security fix is critical for production deployment. The vulnerable SQL file has been completely removed and replaced with a secure process that follows industry best practices for credential management.