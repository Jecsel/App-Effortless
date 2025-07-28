# Production Database Fix - Manual Instructions

## Problem Confirmed
Production deployment at `app.effortlessva.ai` is using a **different database** than development.

**Evidence:**
- Development: `ep-green-art-aep9kegi.c-2.us-east-2.aws.neon.tech` (has 4 users)
- Production: Different database (missing admin user and test users)
- Admin login fails because User ID 5 doesn't exist in production database

## Required Fix
Update production deployment environment variables to use the **same database as development**.

## Manual Deployment Steps

1. **Click the Deploy button** in Replit interface

2. **Set these environment variables** in the deployment configuration:

```
DATABASE_URL=postgresql://neondb_owner:npg_ZCvc8NxI0age@ep-green-art-aep9kegi.c-2.us-east-2.aws.neon.tech/neondb?sslmode=require
ANTHROPIC_API_KEY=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
ZOOM_ACCOUNT_ID=Q2dc0ut7QWeg7E5Q1owwlQ
ZOOM_CLIENT_ID=KzwpSzBtR8qznNYCJY8e1w
ZOOM_CLIENT_SECRET=J1i2yP7hvpt9Lo3SvL5rckKu0cUP34qh
GHL_ACCESS_TOKEN=pit-95e085d1-1d21-40bd-bf7b-e7a16741ae7b
```

3. **Deploy** the application

4. **Test the fix** by logging in at `app.effortlessva.ai`:
   - Email: `tjecsel3@gmail.com`
   - Password: `123123123`
   - Expected: Login successful (User ID 5)

## What This Fixes
- Production will connect to the same Neon database as development
- Admin user (tjecsel3@gmail.com) will be accessible in production
- All existing data (328 meetings, 2,100+ contacts) will be available
- Authentication will work with the updated codebase

## Build Status
✅ Frontend: 827KB built successfully
✅ Backend: 382KB built successfully  
✅ All secrets configured
✅ Ready for deployment