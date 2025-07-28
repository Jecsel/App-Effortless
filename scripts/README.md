# Database Migration Scripts

This directory contains comprehensive database migration tools for safely transferring data from development to production environments.

## Quick Start

### 1. Set Environment Variables
```bash
DATABASE_URL_DEV=postgresql://user:pass@host:port/dev_db
DATABASE_URL_PROD=postgresql://user:pass@host:port/prod_db
```

### 2. Run Migration
```bash
./scripts/migrate-dev-to-prod.sh
```

## Files Overview

| File | Purpose | Technology |
|------|---------|------------|
| `migrate-dev-to-prod.sh` | Main orchestration script | Bash |
| `db-migration.js` | Core migration logic | Node.js + pg_dump |
| `db-validation.js` | Data integrity validation | Node.js + Drizzle |
| `README.md` | This documentation | Markdown |

## Safety Features

✅ **Automatic Backup** - Production database backed up before migration  
✅ **Data Validation** - Comprehensive integrity checks using Drizzle ORM  
✅ **Rollback Capability** - Automatic rollback on failure  
✅ **Error Handling** - Graceful failure with detailed logging  
✅ **Progress Tracking** - Real-time status updates  

## Migration Process

1. **Prerequisites Check** - Validates environment and tools
2. **Production Backup** - Creates timestamped backup
3. **Development Export** - Exports development data
4. **Data Import** - Imports to production with safety checks
5. **Validation** - Comprehensive data integrity validation
6. **Cleanup** - Optional cleanup of temporary files

## Usage Examples

### Interactive Migration (Recommended)
```bash
./scripts/migrate-dev-to-prod.sh
```

### Automated Migration
```bash
./scripts/migrate-dev-to-prod.sh --force --skip-validation
```

### Validation Only
```bash
node scripts/db-validation.js
```

### Custom Migration
```bash
node scripts/db-migration.js --skip-backup
```

## Emergency Procedures

### Manual Rollback
```bash
# Find backup file
ls db-backups/prod-backup-*.sql

# Restore from backup
PGPASSWORD="password" psql -h host -p port -U user -d database < backup_file.sql
```

### Check Migration Status
```bash
node scripts/db-validation.js
```

## Support

- 📖 **Full Guide**: See `../DB_MIGRATION_GUIDE.md` for comprehensive documentation
- 🔧 **Setup Help**: See `../DATABASE_SETUP.md` for environment configuration
- 🚀 **Quick Setup**: See `../SETUP_SEPARATE_DATABASES.md` for initial setup

## Important Notes

⚠️ **Always backup production data before migration**  
⚠️ **Test migration process on staging environment first**  
⚠️ **Schedule migrations during low-usage periods**  
⚠️ **Monitor application logs after migration**