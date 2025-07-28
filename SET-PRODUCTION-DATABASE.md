# Set Production Database to Match Development

## Issue
Production is using a different database than development, causing login failures.

## Current Status
- **Development DATABASE_URL**: `postgresql://neondb_owner:npg_ZCvc8NxI0age@ep-green-art-aep9kegi.c-2.us-east-2.aws.neon.tech/neondb?sslmode=require`
- **Production DATABASE_URL**: Different database (users don't exist)

## Required Action
Set the production DATABASE_URL environment variable to match development exactly.

## How to Fix
1. Go to Replit Secrets in this project
2. Find the `DATABASE_URL` secret
3. Update it to: `postgresql://neondb_owner:npg_ZCvc8NxI0age@ep-green-art-aep9kegi.c-2.us-east-2.aws.neon.tech/neondb?sslmode=require`
4. Restart the production deployment

## Verification
After updating the secret, test login at app.effortlessva.ai:
- Email: tjecsel3@gmail.com  
- Password: 123123123
- Expected: Login successful (User ID 5)

## Why This Works
Both development and production will connect to the same Neon database instance where User ID 5 (admin) exists.