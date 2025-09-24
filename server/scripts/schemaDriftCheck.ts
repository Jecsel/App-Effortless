#!/usr/bin/env node

/**
 * Schema Drift Detection Utility
 * Detects differences between code-defined schema and actual database schema
 * Usage: npm run db:schema:drift
 */

import dotenv from 'dotenv';
import { exec } from 'child_process';
import { promisify } from 'util';
import * as schema from '@shared/schema';
import { db, pool } from '../db';

// Load environment variables
dotenv.config();

const execAsync = promisify(exec);

interface SchemaCheckResult {
  hasChanges: boolean;
  changes: string[];
  codeSchema: string[];
  dbSchema: string[];
  recommendation: string;
}

/**
 * Get list of tables defined in the code schema
 */
function getCodeSchema(): string[] {
  const tables: string[] = [];
  
  // Extract table names from the schema object
  for (const key of Object.keys(schema)) {
    const tableDefinition = (schema as any)[key];
    if (tableDefinition && typeof tableDefinition === 'object' && tableDefinition._ && tableDefinition._.name) {
      tables.push(tableDefinition._.name);
    }
  }
  
  return tables.sort();
}

/**
 * Get list of tables in the actual database
 */
async function getDbSchema(): Promise<string[]> {
  try {
    const query = `
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public' 
        AND table_type = 'BASE TABLE'
        AND table_name NOT LIKE '\\_%' ESCAPE '\\'
        AND table_name NOT IN ('drizzle_migrations', '__drizzle_migrations', 'session')
      ORDER BY table_name
    `;
    
    const result = await db.execute(query);
    
    // Extract table names from the result
    const tables = result.rows.map((row: any) => row.table_name);
    return tables;
  } catch (error) {
    console.error('❌ Failed to query database schema:', error);
    throw error;
  }
}

/**
 * Run drizzle-kit push in dry-run mode to detect schema changes
 */
async function getDrizzleChanges(): Promise<{ hasChanges: boolean; changes: string[] }> {
  try {
    const { stdout, stderr } = await execAsync('npx drizzle-kit push --dry-run', {
      env: {
        ...process.env,
        DATABASE_URL: process.env.DATABASE_URL,
        NODE_ENV: process.env.NODE_ENV || 'development'
      },
      timeout: 30000 // 30 seconds timeout
    });

    const output = stdout + stderr;
    
    // Check if there are no changes
    if (output.includes('No SQL statements to execute') ||
        output.includes('nothing to push') ||
        output.includes('Database schema is up to date') ||
        output.includes('No schema changes')) {
      return { hasChanges: false, changes: [] };
    }
    
    // Parse changes from the output
    const changes: string[] = [];
    const lines = output.split('\n');
    
    for (const line of lines) {
      const trimmedLine = line.trim();
      if (trimmedLine && !trimmedLine.startsWith('[') && 
          !trimmedLine.includes('drizzle-kit') && 
          !trimmedLine.includes('Reading config') &&
          !trimmedLine.includes('Using') &&
          (trimmedLine.includes('CREATE') || 
           trimmedLine.includes('ALTER') || 
           trimmedLine.includes('DROP'))) {
        changes.push(trimmedLine);
      }
    }
    
    return { hasChanges: changes.length > 0, changes };
  } catch (error) {
    console.error('❌ Failed to run drizzle-kit dry-run:', error);
    return { hasChanges: false, changes: [] };
  }
}

/**
 * Main schema drift check
 */
async function checkSchemaDrift(): Promise<SchemaCheckResult> {
  console.log('🔍 Schema Drift Detection Tool');
  console.log('===============================');
  console.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`Timestamp: ${new Date().toISOString()}`);
  console.log('');

  // Validate DATABASE_URL exists
  if (!process.env.DATABASE_URL) {
    console.error('❌ ERROR: DATABASE_URL environment variable is not set');
    process.exit(1);
  }

  try {
    // Get code schema
    console.log('📚 Analyzing code schema...');
    const codeSchema = getCodeSchema();
    console.log(`   Found ${codeSchema.length} tables in code`);

    // Get database schema
    console.log('🗄️ Analyzing database schema...');
    const dbSchema = await getDbSchema();
    console.log(`   Found ${dbSchema.length} tables in database`);

    // Check for differences
    const missingInDb = codeSchema.filter(table => !dbSchema.includes(table));
    const extraInDb = dbSchema.filter(table => !codeSchema.includes(table));
    
    // Get detailed changes from drizzle-kit
    console.log('🔧 Running detailed schema analysis...');
    const drizzleChanges = await getDrizzleChanges();
    
    const changes: string[] = [];
    
    if (missingInDb.length > 0) {
      changes.push(`Missing tables in database: ${missingInDb.join(', ')}`);
    }
    
    if (extraInDb.length > 0) {
      changes.push(`Extra tables in database (not in code): ${extraInDb.join(', ')}`);
    }
    
    if (drizzleChanges.hasChanges) {
      changes.push(...drizzleChanges.changes);
    }
    
    const hasChanges = changes.length > 0;
    
    // Determine recommendation
    let recommendation = '';
    if (!hasChanges) {
      recommendation = 'No action needed - schema is in sync';
    } else if (missingInDb.length > 0 || drizzleChanges.hasChanges) {
      recommendation = 'Run "npm run db:push" to apply migrations';
    } else if (extraInDb.length > 0) {
      recommendation = 'Review extra tables - they may need to be added to code schema or removed from database';
    }
    
    const result: SchemaCheckResult = {
      hasChanges,
      changes,
      codeSchema,
      dbSchema,
      recommendation
    };
    
    // Display results
    console.log('');
    console.log('📊 Schema Drift Report');
    console.log('=====================');
    
    if (!hasChanges) {
      console.log('✅ Database schema is in sync with code schema');
    } else {
      console.log('⚠️ Schema drift detected!');
      console.log('');
      console.log('Changes required:');
      changes.forEach((change, index) => {
        console.log(`  ${index + 1}. ${change}`);
      });
    }
    
    console.log('');
    console.log('📋 Summary:');
    console.log(`  - Tables in code: ${codeSchema.length}`);
    console.log(`  - Tables in database: ${dbSchema.length}`);
    console.log(`  - Schema drift: ${hasChanges ? 'YES' : 'NO'}`);
    console.log('');
    console.log(`💡 Recommendation: ${recommendation}`);
    
    return result;
  } catch (error) {
    console.error('');
    console.error('❌ Schema drift check failed:', error);
    throw error;
  } finally {
    // Clean up database connection
    await pool.end();
  }
}

// Handle unhandled rejections
process.on('unhandledRejection', (error) => {
  console.error('❌ Unhandled rejection:', error);
  process.exit(1);
});

// Run the main function
checkSchemaDrift()
  .then((result) => {
    process.exit(result.hasChanges ? 1 : 0);
  })
  .catch((error) => {
    console.error('❌ Fatal error:', error);
    process.exit(1);
  });