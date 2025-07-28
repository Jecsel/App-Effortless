# Quick Setup: Separate Database URLs

## Step 1: Choose Your Database Strategy

### Recommended: Current DB → Production, New DB → Development

Your current database contains valuable data (328 meetings, 2120+ contacts). I recommend:
- Keep current `DATABASE_URL` as your production database
- Create a new database for development

## Step 2: Set Up Environment Variables

### For Replit Secrets:
1. Go to your Replit project
2. Click on "Secrets" (lock icon) in the left sidebar
3. Add these new secrets:

**Keep your current data as production:**
```
DATABASE_URL_PROD = [your current DATABASE_URL value]
DATABASE_URL_DEV = [your new development database URL]
```

**Or make current data development:**
```
DATABASE_URL_DEV = [your current DATABASE_URL value]  
DATABASE_URL_PROD = [your new production database URL]
```

## Step 3: Create New Database

### Option A: Create Neon Database
1. Go to https://neon.tech/
2. Create a new database
3. Copy the connection string
4. Use it for your new environment

### Option B: Create Another Replit Database
1. You might be able to create additional PostgreSQL databases in Replit
2. Check if you can provision another database instance

## Step 4: Test the Setup

Once you've set the environment variables:

### Test Development
```bash
NODE_ENV=development npm run db:push
```

### Test Production  
```bash
NODE_ENV=production npm run db:push
```

## Step 5: Verification

The application will automatically:
- Use `DATABASE_URL_DEV` when running in development
- Use `DATABASE_URL_PROD` when running in production
- Fall back to `DATABASE_URL` if the specific environment URL isn't set

## Important Notes

⚠️ **Backup First**: Before making changes, ensure your current data is backed up
⚠️ **Schema Sync**: After setting up, push your schema to both databases
⚠️ **Data Migration**: You may need to migrate some data between databases

## Need Help?

If you need help:
1. Creating a new database
2. Setting up the environment variables
3. Migrating data between databases

Just let me know which step you'd like help with!