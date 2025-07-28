#!/bin/bash

# Database Migration Script - Development to Production
# This script orchestrates the complete migration process

set -e  # Exit on any error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[$(date '+%Y-%m-%d %H:%M:%S')]${NC} $1"
}

print_success() {
    echo -e "${GREEN}✅ $1${NC}"
}

print_warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

print_error() {
    echo -e "${RED}❌ $1${NC}"
}

# Check prerequisites
check_prerequisites() {
    print_status "Checking prerequisites..."
    
    # Check if required environment variables are set
    if [[ -z "$DATABASE_URL_DEV" && -z "$DATABASE_URL" ]]; then
        print_error "DATABASE_URL_DEV or DATABASE_URL must be set"
        exit 1
    fi
    
    if [[ -z "$DATABASE_URL_PROD" && -z "$DATABASE_URL" ]]; then
        print_error "DATABASE_URL_PROD or DATABASE_URL must be set"
        exit 1
    fi
    
    # Check if pg_dump and psql are available
    if ! command -v pg_dump &> /dev/null; then
        print_error "pg_dump is not installed or not in PATH"
        exit 1
    fi
    
    if ! command -v psql &> /dev/null; then
        print_error "psql is not installed or not in PATH"
        exit 1
    fi
    
    # Check if Node.js is available for validation
    if ! command -v node &> /dev/null; then
        print_warning "Node.js not found - validation will be skipped"
    fi
    
    print_success "Prerequisites check passed"
}

# Confirmation prompt
confirm_migration() {
    echo
    print_warning "IMPORTANT: This will replace ALL data in the production database!"
    print_warning "Make sure you have:"
    print_warning "1. Verified your development database contains the correct data"
    print_warning "2. Notified users that the system will be temporarily unavailable"
    print_warning "3. Confirmed that both database URLs are correct"
    echo
    
    if [[ "$1" != "--force" ]]; then
        read -p "Do you want to continue? (yes/no): " -r
        if [[ ! $REPLY =~ ^[Yy][Ee][Ss]$ ]]; then
            print_status "Migration cancelled by user"
            exit 0
        fi
    fi
}

# Parse command line arguments
FORCE_MODE=false
SKIP_VALIDATION=false
KEEP_LOGS=false

while [[ $# -gt 0 ]]; do
    case $1 in
        --force)
            FORCE_MODE=true
            shift
            ;;
        --skip-validation)
            SKIP_VALIDATION=true
            shift
            ;;
        --keep-logs)
            KEEP_LOGS=true
            shift
            ;;
        --help)
            echo "Usage: $0 [OPTIONS]"
            echo "Options:"
            echo "  --force              Skip confirmation prompts"
            echo "  --skip-validation    Skip post-migration validation"
            echo "  --keep-logs         Keep all log files after migration"
            echo "  --help              Show this help message"
            exit 0
            ;;
        *)
            print_error "Unknown option: $1"
            echo "Use --help for usage information"
            exit 1
            ;;
    esac
done

# Main migration process
main() {
    print_status "Starting database migration from development to production"
    echo "======================================================================="
    
    # Step 1: Prerequisites check
    check_prerequisites
    
    # Step 2: Confirmation
    if [[ "$FORCE_MODE" == true ]]; then
        confirm_migration --force
    else
        confirm_migration
    fi
    
    # Step 3: Run the migration
    print_status "Executing migration script..."
    
    local migration_args=""
    if [[ "$SKIP_VALIDATION" == true ]]; then
        migration_args="$migration_args --skip-validation"
    fi
    
    # Execute the Node.js migration script
    if node scripts/db-migration.js $migration_args; then
        print_success "Migration completed successfully!"
    else
        print_error "Migration failed!"
        print_status "Check the logs above for details"
        print_status "If a backup was created, you can restore it manually"
        exit 1
    fi
    
    # Step 4: Run additional validation if requested and available
    if [[ "$SKIP_VALIDATION" != true ]] && command -v node &> /dev/null; then
        print_status "Running additional validation..."
        
        if node scripts/db-validation.js; then
            print_success "Additional validation passed!"
        else
            print_warning "Additional validation found issues - check the report above"
        fi
    fi
    
    # Step 5: Cleanup (optional)
    if [[ "$KEEP_LOGS" != true ]]; then
        print_status "Cleaning up temporary files..."
        # Note: The actual cleanup would be implemented in the Node.js script
        # This is just a placeholder for the shell script structure
    fi
    
    echo "======================================================================="
    print_success "Migration process completed!"
    print_status "Your production database now contains the development data"
    print_status "Monitor your application logs to ensure everything is working correctly"
}

# Run main function
main "$@"