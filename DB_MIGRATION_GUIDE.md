# Database Migration Guide

## Overview

This guide explains how to use the comprehensive database migration system that combines PostgreSQL's native tools with Drizzle ORM validation for safe and reliable data transfer from development to production.

## Migration System Components

### 1. `db-migration.js` - Main Migration Script
- **Purpose**: Orchestrates the complete migration process
- **Features**: Backup creation, data export/import, rollback capability
- **Technology**: Uses `pg_dump` and `psql` for reliable data transfer

### 2. `db-validation.js` - Data Integrity Validation
- **Purpose**: Validates data integrity using Drizzle ORM
- **Features**: Foreign key validation, data consistency checks, statistics
- **Technology**: Uses your existing Drizzle schema for type-safe validation

### 3. `migrate-dev-to-prod.sh` - Orchestration Script
- **Purpose**: User-friendly wrapper with safety checks and confirmations
- **Features**: Prerequisites checking, colored output, error handling
- **Technology**: Bash script with comprehensive error handling

## Prerequisites

### Environment Variables Required
```bash
DATABASE_URL_DEV=postgresql://user:pass@host:port/dev_db
DATABASE_URL_PROD=postgresql://user:pass@host:port/prod_db
```

### System Requirements
- PostgreSQL client tools (`pg_dump`, `psql`)
- Node.js (for validation scripts)
- Bash shell (for orchestration script)

### Database Permissions
The database user must have:
- `SELECT`, `INSERT`, `UPDATE`, `DELETE` permissions on all tables
- `TRUNCATE` permission for data clearing
- `CREATE`, `DROP` permissions for schema operations

## Migration Process

### Step 1: Pre-Migration Checklist
- [ ] Verify development database contains correct data
- [ ] Ensure both database URLs are accessible
- [ ] Notify users of system maintenance window
- [ ] Confirm backup storage location exists

### Step 2: Run Migration

#### Option A: Interactive Mode (Recommended)
```bash
chmod +x scripts/migrate-dev-to-prod.sh
./scripts/migrate-dev-to-prod.sh
```

#### Option B: Automated Mode
```bash
./scripts/migrate-dev-to-prod.sh --force --skip-validation
```

#### Option C: Direct Script Execution
```bash
node scripts/db-migration.js
```

## Migration Options

### Command Line Arguments

**Shell Script Options:**
- `--force`: Skip confirmation prompts
- `--skip-validation`: Skip post-migration validation
- `--keep-logs`: Preserve all backup and log files
- `--help`: Show usage information

**Node.js Script Options:**
- `--skip-backup`: Skip production backup (not recommended)
- `--skip-validation`: Skip validation checks

## Safety Features

### 1. Automatic Backup
- Creates timestamped backup of production database before migration
- Stored in `db-backups/` directory
- Used for automatic rollback on failure

### 2. Data Validation
- Validates foreign key relationships
- Checks data consistency and constraints
- Generates comprehensive statistics report

### 3. Rollback Mechanism
- Automatic rollback on migration failure
- Manual rollback using backup files
- Preserves data integrity

### 4. Error Handling
- Comprehensive error detection and reporting
- Graceful failure with cleanup
- Detailed logging for troubleshooting

## File Structure After Migration

```
db-backups/
├── prod-backup-2025-01-28T12-00-00-000Z.sql    # Production backup
├── dev-export-2025-01-28T12-00-00-000Z.sql     # Development export
└── migration-log-2025-01-28T12-00-00-000Z.txt  # Migration log
```

## Validation Reports

The validation system checks:

### Foreign Key Integrity
- Meetings → Users relationships
- Analyses → Meetings relationships  
- Transcripts → Meetings relationships
- All other foreign key constraints

### Data Consistency
- Duplicate detection
- Orphaned records identification
- Cross-table consistency checks

### Data Types & Constraints
- NULL value validation
- JSON field format checking
- Constraint violation detection

### Database Statistics
- Record counts per table
- Meeting date ranges and averages
- Analysis completion rates
- User activity metrics

## Troubleshooting

### Common Issues

#### Connection Errors
**Problem**: `Connection refused` or `timeout`
**Solution**: 
- Verify database URLs are correct
- Check network connectivity
- Ensure database servers are running

#### Permission Errors
**Problem**: `Permission denied` during dump/restore
**Solution**:
- Verify database user has required permissions
- Check if user can access all required tables
- Ensure SSL settings match database requirements

#### Memory Issues
**Problem**: `Out of memory` during large data transfers
**Solution**:
- Use `--no-owner --no-privileges` flags (already included)
- Process in smaller chunks for very large databases
- Increase system memory or use streaming options

#### Validation Failures
**Problem**: Post-migration validation reports issues
**Solution**:
- Review validation report details
- Check if issues existed in source database
- Use rollback if data integrity is compromised

### Recovery Procedures

#### Manual Rollback
If automatic rollback fails:
```bash
# Find your backup file
ls db-backups/prod-backup-*.sql

# Restore manually
PGPASSWORD="your_password" psql -h host -p port -U username -d database < backup_file.sql
```

#### Partial Migration Recovery
If migration partially completes:
```bash
# Clear corrupted data
node scripts/db-validation.js  # Check current state
# Then restore from backup as above
```

## Best Practices

### Before Migration
1. **Test the migration process** on a staging environment first
2. **Schedule during low-usage periods** to minimize user impact
3. **Backup critical data** independently of the migration process
4. **Communicate maintenance window** to all stakeholders

### During Migration
1. **Monitor the process** - don't leave unattended
2. **Watch for error messages** and respond promptly
3. **Keep backup files** until migration is confirmed successful
4. **Verify application functionality** immediately after migration

### After Migration
1. **Run validation checks** to ensure data integrity
2. **Test critical application functions** with real data
3. **Monitor error logs** for several hours post-migration
4. **Keep backup files** for at least 48 hours

## Performance Considerations

### Large Database Optimizations
- Migration time scales with database size
- Expect 1-5 minutes per GB of data
- Network speed affects transfer time
- Consider compression for remote databases

### Downtime Estimation
- Small database (<1GB): 5-15 minutes
- Medium database (1-10GB): 15-60 minutes  
- Large database (>10GB): 1+ hours

## Security Considerations

### Password Security
- Database passwords are visible in process lists during migration
- Use environment variables instead of command-line arguments
- Clear bash history after migration if needed

### Network Security
- Ensure encrypted connections (SSL) for remote databases
- Use VPN or private networks when possible
- Limit database access to migration source only

### Backup Security
- Backup files contain full database content
- Store in secure location with appropriate permissions
- Delete old backups according to retention policy

## Monitoring and Logging

### Migration Logs
- All operations are logged with timestamps
- Error details captured for troubleshooting
- Success/failure status clearly indicated

### Validation Reports
- Comprehensive statistics generated
- Issues categorized by severity
- Recommendations provided for fixes

### Performance Metrics
- Migration duration tracking
- Data transfer rates
- Validation processing time

## Support and Maintenance

### Regular Maintenance
- Review and clean old backup files monthly
- Test migration process quarterly on staging
- Update scripts when schema changes occur

### Getting Help
If you encounter issues:
1. Check the troubleshooting section above
2. Review migration logs in `db-backups/` directory
3. Run validation script independently for detailed error analysis
4. Contact system administrator with specific error messages

## Advanced Usage

### Custom Validation Rules
You can extend the validation system by modifying `db-validation.js`:
- Add application-specific checks
- Include business rule validation
- Create custom reporting formats

### Selective Data Migration
Modify `db-migration.js` to migrate specific tables:
- Use `pg_dump -t table_name` for specific tables
- Implement custom data filtering
- Handle dependencies between tables

### Integration with CI/CD
The migration scripts can be integrated into deployment pipelines:
- Use `--force` flag for automated deployments
- Include validation as a deployment gate
- Set up monitoring and alerting for migration failures