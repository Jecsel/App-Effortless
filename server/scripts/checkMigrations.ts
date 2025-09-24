#!/usr/bin/env node

/**
 * Standalone script to check and apply database migrations
 * Can be run manually or as part of deployment process
 * Usage: npm run migrations:check
 */

import dotenv from 'dotenv';
import { migrationManager } from '../utils/migrationManager';

// Load environment variables
dotenv.config();

async function main() {
  console.log('🚀 Database Migration Check Script');
  console.log('===================================');
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`Timestamp: ${new Date().toISOString()}`);
  console.log('');

  // Validate DATABASE_URL exists
  if (!process.env.DATABASE_URL) {
    console.error('❌ ERROR: DATABASE_URL environment variable is not set');
    console.error('Please ensure DATABASE_URL is configured in your environment');
    process.exit(1);
  }

  try {
    // Run migration check with a timeout to prevent hanging
    const timeoutPromise = new Promise<never>((_, reject) => {
      setTimeout(() => reject(new Error('Migration check timed out after 30 seconds')), 30000);
    });
    
    const result = await Promise.race([
      migrationManager.checkAndApplyMigrations(),
      timeoutPromise
    ]);
    
    console.log('');
    console.log('Migration Result:');
    console.log('-----------------');
    console.log(`✓ Success: ${result.success}`);
    console.log(`✓ Message: ${result.message}`);
    console.log(`✓ Changes Applied: ${result.appliedChanges ? 'Yes' : 'No'}`);
    
    if (result.output && process.env.VERBOSE) {
      console.log('');
      console.log('Output Details:');
      console.log(result.output);
    }

    if (!result.success) {
      console.error('');
      console.error('❌ Migration check failed');
      if (result.error) {
        console.error('Error details:', result.error.message);
      }
      process.exit(1);
    }

    console.log('');
    console.log('✅ Migration check completed successfully');
    process.exit(0);

  } catch (error) {
    console.error('');
    console.error('❌ Unexpected error during migration check:');
    console.error(error);
    process.exit(1);
  }
}

// Handle unhandled rejections
process.on('unhandledRejection', (error) => {
  console.error('❌ Unhandled rejection:', error);
  process.exit(1);
});

// Run the main function
main().catch((error) => {
  console.error('❌ Fatal error:', error);
  process.exit(1);
});