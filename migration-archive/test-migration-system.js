#!/usr/bin/env node

/**
 * Test Migration System
 * Demonstrates all components of the database migration system
 * without requiring separate databases
 */

import DatabaseValidator from './db-validation.js';

class MigrationSystemTester {
  constructor() {
    this.testResults = {
      validation: null,
      configuration: null,
      components: null
    };
  }

  /**
   * Test environment configuration
   */
  testConfiguration() {
    console.log('🔧 Testing Migration System Configuration...\n');
    
    const config = {
      currentDb: process.env.DATABASE_URL ? 'Available' : 'Missing',
      devDb: process.env.DATABASE_URL_DEV ? 'Available' : 'Missing',
      prodDb: process.env.DATABASE_URL_PROD ? 'Available' : 'Missing',
      nodeEnv: process.env.NODE_ENV || 'Not Set',
      pgTools: {
        pgDump: this.commandExists('pg_dump'),
        psql: this.commandExists('psql')
      }
    };
    
    console.log('📊 Environment Configuration:');
    console.log(`  DATABASE_URL: ${config.currentDb}`);
    console.log(`  DATABASE_URL_DEV: ${config.devDb}`);
    console.log(`  DATABASE_URL_PROD: ${config.prodDb}`);
    console.log(`  NODE_ENV: ${config.nodeEnv}`);
    console.log(`  pg_dump available: ${config.pgTools.pgDump ? 'Yes' : 'No'}`);
    console.log(`  psql available: ${config.pgTools.psql ? 'Yes' : 'No'}`);
    
    // Check migration readiness
    const hasRequiredDbs = (config.devDb === 'Available' && config.prodDb === 'Available') || 
                          config.currentDb === 'Available';
    const hasTools = config.pgTools.pgDump && config.pgTools.psql;
    
    console.log(`\n🎯 Migration Readiness: ${hasRequiredDbs && hasTools ? '✅ Ready' : '⚠️  Needs Setup'}`);
    
    if (!hasRequiredDbs) {
      console.log('   📌 Need: Separate DATABASE_URL_DEV and DATABASE_URL_PROD');
    }
    if (!hasTools) {
      console.log('   📌 Need: PostgreSQL client tools (pg_dump, psql)');
    }
    
    this.testResults.configuration = config;
    return config;
  }

  /**
   * Check if command exists
   */
  commandExists(command) {
    // Allowlist of commands for security
    const allowedCommands = ['pg_dump', 'psql'];
    if (!allowedCommands.includes(command)) {
      return false;
    }
    
    try {
      const { spawnSync } = require('child_process');
      // Use spawnSync with separate arguments to prevent command injection
      const result = spawnSync(command, ['--version'], { 
        stdio: 'ignore',
        timeout: 5000  // 5 second timeout
      });
      return result.status === 0;
    } catch {
      return false;
    }
  }

  /**
   * Test database validation system
   */
  async testValidation() {
    console.log('\n🔍 Testing Database Validation System...\n');
    
    const databaseUrl = process.env.DATABASE_URL_PROD || 
                       process.env.DATABASE_URL_DEV || 
                       process.env.DATABASE_URL;
    
    if (!databaseUrl) {
      console.log('❌ No database URL available for validation testing');
      return null;
    }
    
    try {
      const validator = new DatabaseValidator(databaseUrl);
      const results = await validator.validate();
      
      console.log('📋 Validation Test Results:');
      console.log(`  Status: ${results.success ? '✅ Passed' : '⚠️  Issues Found'}`);
      console.log(`  Total Issues: ${results.issues.length}`);
      
      if (results.stats) {
        console.log('  Database Stats:');
        Object.entries(results.stats).forEach(([key, value]) => {
          if (typeof value === 'number') {
            console.log(`    ${key}: ${value}`);
          }
        });
      }
      
      if (results.issues.length > 0) {
        console.log('  Top Issues:');
        results.issues.slice(0, 3).forEach((issue, index) => {
          console.log(`    ${index + 1}. ${issue}`);
        });
        if (results.issues.length > 3) {
          console.log(`    ... and ${results.issues.length - 3} more`);
        }
      }
      
      await validator.close();
      this.testResults.validation = results;
      return results;
      
    } catch (error) {
      console.log(`❌ Validation test failed: ${error.message}`);
      return null;
    }
  }

  /**
   * Test migration components
   */
  testComponents() {
    console.log('\n🧩 Testing Migration Components...\n');
    
    const components = {
      migrationScript: this.fileExists('./db-migration.js'),
      validationScript: this.fileExists('./db-validation.js'),
      shellScript: this.fileExists('./migrate-dev-to-prod.sh'),
      backupDir: this.directoryExists('../db-backups') || this.canCreateDirectory('../db-backups')
    };
    
    console.log('📁 Component Availability:');
    console.log(`  Migration Engine: ${components.migrationScript ? '✅' : '❌'} db-migration.js`);
    console.log(`  Validation System: ${components.validationScript ? '✅' : '❌'} db-validation.js`);
    console.log(`  Shell Orchestrator: ${components.shellScript ? '✅' : '❌'} migrate-dev-to-prod.sh`);
    console.log(`  Backup Directory: ${components.backupDir ? '✅' : '❌'} db-backups/`);
    
    const allComponentsReady = Object.values(components).every(Boolean);
    console.log(`\n🎯 Components Status: ${allComponentsReady ? '✅ All Ready' : '⚠️  Some Missing'}`);
    
    this.testResults.components = components;
    return components;
  }

  /**
   * Check if file exists
   */
  fileExists(path) {
    try {
      const fs = require('fs');
      return fs.existsSync(path);
    } catch {
      return false;
    }
  }

  /**
   * Check if directory exists
   */
  directoryExists(path) {
    try {
      const fs = require('fs');
      const stat = fs.statSync(path);
      return stat.isDirectory();
    } catch {
      return false;
    }
  }

  /**
   * Check if we can create directory
   */
  canCreateDirectory(path) {
    try {
      const fs = require('fs');
      const dirname = require('path').dirname(path);
      return fs.existsSync(dirname);
    } catch {
      return false;
    }
  }

  /**
   * Generate test recommendations
   */
  generateRecommendations() {
    console.log('\n💡 Test Recommendations:\n');
    
    const config = this.testResults.configuration;
    const validation = this.testResults.validation;
    const components = this.testResults.components;
    
    // Database setup recommendations
    if (config.devDb === 'Missing' || config.prodDb === 'Missing') {
      console.log('📌 Database Setup:');
      console.log('   1. Create separate databases for development and production');
      console.log('   2. Set DATABASE_URL_DEV and DATABASE_URL_PROD environment variables');
      console.log('   3. See SETUP_SEPARATE_DATABASES.md for detailed instructions');
      console.log('');
    }
    
    // Data integrity recommendations
    if (validation && !validation.success) {
      console.log('📌 Data Integrity:');
      console.log('   1. Review validation issues before migration');
      console.log('   2. Fix foreign key relationship problems');
      console.log('   3. Clean up orphaned records if necessary');
      console.log('');
    }
    
    // Tool setup recommendations
    if (!config.pgTools.pgDump || !config.pgTools.psql) {
      console.log('📌 Tool Setup:');
      console.log('   1. Install PostgreSQL client tools (pg_dump, psql)');
      console.log('   2. Ensure tools are available in system PATH');
      console.log('   3. Test connection to both databases');
      console.log('');
    }
    
    // Next steps
    console.log('🚀 Next Steps:');
    if (config.devDb === 'Available' && config.prodDb === 'Available') {
      console.log('   ✅ Ready to run: ./scripts/migrate-dev-to-prod.sh');
    } else {
      console.log('   1. Set up separate database URLs');
      console.log('   2. Run this test again to verify setup');
      console.log('   3. Perform migration with: ./scripts/migrate-dev-to-prod.sh');
    }
    console.log('   4. Monitor application after migration');
    console.log('   5. Keep backup files for rollback if needed');
  }

  /**
   * Run comprehensive test
   */
  async runFullTest() {
    console.log('🚀 Database Migration System Test\n');
    console.log('=' .repeat(60));
    
    try {
      // Test configuration
      this.testConfiguration();
      
      // Test validation
      await this.testValidation();
      
      // Test components
      this.testComponents();
      
      // Generate recommendations
      this.generateRecommendations();
      
      console.log('\n' + '='.repeat(60));
      console.log('✅ Migration System Test Complete\n');
      
      return this.testResults;
      
    } catch (error) {
      console.error('\n❌ Test failed:', error.message);
      throw error;
    }
  }
}

// CLI usage
if (import.meta.url === `file://${process.argv[1]}`) {
  const tester = new MigrationSystemTester();
  
  tester.runFullTest()
    .then(() => {
      console.log('Test completed successfully');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Test failed:', error.message);
      process.exit(1);
    });
}

export default MigrationSystemTester;