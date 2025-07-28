#!/usr/bin/env node

/**
 * Database Validation Script
 * Uses Drizzle ORM to validate data integrity after migration
 */

import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { eq, isNull } from 'drizzle-orm';
import * as schema from '../shared/schema.ts';

class DatabaseValidator {
  constructor(databaseUrl) {
    this.sql = postgres(databaseUrl);
    this.db = drizzle(this.sql, { schema });
  }

  async close() {
    await this.sql.end();
  }

  /**
   * Validate foreign key relationships
   */
  async validateForeignKeys() {
    console.log('🔍 Validating foreign key relationships...');
    
    const issues = [];
    
    try {
      // Check meetings -> users relationship
      const orphanMeetings = await this.db
        .select({ id: schema.meetings.id, userId: schema.meetings.userId })
        .from(schema.meetings)
        .leftJoin(schema.users, eq(schema.meetings.userId, schema.users.id))
        .where(isNull(schema.users.id));
      
      if (orphanMeetings.length > 0) {
        issues.push(`${orphanMeetings.length} meetings have invalid user references`);
      }
      
      // Check analyses -> meetings relationship
      const orphanAnalyses = await this.db
        .select({ id: schema.analyses.id, meetingId: schema.analyses.meetingId })
        .from(schema.analyses)
        .leftJoin(schema.meetings, eq(schema.analyses.meetingId, schema.meetings.id))
        .where(isNull(schema.meetings.id));
      
      if (orphanAnalyses.length > 0) {
        issues.push(`${orphanAnalyses.length} analyses have invalid meeting references`);
      }
      
      // Check transcripts -> meetings relationship
      const orphanTranscripts = await this.db
        .select({ id: schema.transcripts.id, meetingId: schema.transcripts.meetingId })
        .from(schema.transcripts)
        .leftJoin(schema.meetings, eq(schema.transcripts.meetingId, schema.meetings.id))
        .where(isNull(schema.meetings.id));
      
      if (orphanTranscripts.length > 0) {
        issues.push(`${orphanTranscripts.length} transcripts have invalid meeting references`);
      }
      
    } catch (error) {
      issues.push(`Foreign key validation failed: ${error.message}`);
    }
    
    return issues;
  }

  /**
   * Validate data consistency
   */
  async validateDataConsistency() {
    console.log('🔍 Validating data consistency...');
    
    const issues = [];
    
    try {
      // Check for meetings without transcripts
      const meetingsWithoutTranscripts = await this.db
        .select({ id: schema.meetings.id, title: schema.meetings.title })
        .from(schema.meetings)
        .leftJoin(schema.transcripts, eq(schema.meetings.id, schema.transcripts.meetingId))
        .where(isNull(schema.transcripts.id));
      
      if (meetingsWithoutTranscripts.length > 0) {
        console.log(`ℹ️  ${meetingsWithoutTranscripts.length} meetings don't have transcripts (this may be normal)`);
      }
      
      // Check for duplicate Zoom meeting IDs
      const duplicateZoomIds = await this.sql`
        SELECT zoom_meeting_id, COUNT(*) as count 
        FROM meetings 
        GROUP BY zoom_meeting_id 
        HAVING COUNT(*) > 1
      `;
      
      if (duplicateZoomIds.length > 0) {
        issues.push(`${duplicateZoomIds.length} duplicate Zoom meeting IDs found`);
      }
      
      // Check for users without any meetings
      const usersWithoutMeetings = await this.db
        .select({ id: schema.users.id, username: schema.users.username })
        .from(schema.users)
        .leftJoin(schema.meetings, eq(schema.users.id, schema.meetings.userId))
        .where(isNull(schema.meetings.id));
      
      if (usersWithoutMeetings.length > 0) {
        console.log(`ℹ️  ${usersWithoutMeetings.length} users don't have any meetings`);
      }
      
    } catch (error) {
      issues.push(`Data consistency validation failed: ${error.message}`);
    }
    
    return issues;
  }

  /**
   * Validate data types and constraints
   */
  async validateDataTypes() {
    console.log('🔍 Validating data types and constraints...');
    
    const issues = [];
    
    try {
      // Check for null required fields
      const usersWithNullUsernames = await this.db
        .select({ id: schema.users.id })
        .from(schema.users)
        .where(isNull(schema.users.username));
      
      if (usersWithNullUsernames.length > 0) {
        issues.push(`${usersWithNullUsernames.length} users have null usernames`);
      }
      
      // Check meeting data validity
      const invalidMeetings = await this.sql`
        SELECT id, title, start_time, duration 
        FROM meetings 
        WHERE title IS NULL 
           OR start_time IS NULL 
           OR duration < 0
      `;
      
      if (invalidMeetings.length > 0) {
        issues.push(`${invalidMeetings.length} meetings have invalid data`);
      }
      
      // Check for invalid JSON in participants field
      const invalidParticipants = await this.sql`
        SELECT id, title 
        FROM meetings 
        WHERE participants IS NOT NULL 
          AND NOT (participants::text ~ '^\\[.*\\]$')
      `;
      
      if (invalidParticipants.length > 0) {
        issues.push(`${invalidParticipants.length} meetings have invalid participants JSON`);
      }
      
    } catch (error) {
      issues.push(`Data type validation failed: ${error.message}`);
    }
    
    return issues;
  }

  /**
   * Get database statistics
   */
  async getDatabaseStats() {
    console.log('📊 Collecting database statistics...');
    
    const stats = {};
    
    try {
      // Table counts
      const tables = ['users', 'meetings', 'transcripts', 'analyses', 'ghl_contacts', 'meeting_client_links', 'sync_history'];
      
      for (const table of tables) {
        const result = await this.sql`SELECT COUNT(*) as count FROM ${this.sql(table)}`;
        stats[table] = parseInt(result[0].count);
      }
      
      // Additional metrics
      const meetingStats = await this.sql`
        SELECT 
          MIN(start_time) as earliest_meeting,
          MAX(start_time) as latest_meeting,
          AVG(duration) as avg_duration,
          COUNT(DISTINCT user_id) as unique_users
        FROM meetings
      `;
      
      if (meetingStats.length > 0) {
        stats.meeting_metrics = meetingStats[0];
      }
      
      // Analysis completion rate
      const analysisRate = await this.sql`
        SELECT 
          COUNT(DISTINCT m.id) as total_meetings,
          COUNT(DISTINCT a.meeting_id) as analyzed_meetings,
          ROUND(COUNT(DISTINCT a.meeting_id) * 100.0 / COUNT(DISTINCT m.id), 2) as completion_rate
        FROM meetings m
        LEFT JOIN analyses a ON m.id = a.meeting_id
      `;
      
      if (analysisRate.length > 0) {
        stats.analysis_completion = analysisRate[0];
      }
      
    } catch (error) {
      console.warn(`Failed to collect some statistics: ${error.message}`);
    }
    
    return stats;
  }

  /**
   * Run comprehensive validation
   */
  async validate() {
    console.log('🚀 Starting comprehensive database validation...\n');
    
    const results = {
      timestamp: new Date().toISOString(),
      issues: [],
      stats: {},
      success: true
    };
    
    try {
      // Collect statistics first
      results.stats = await this.getDatabaseStats();
      
      // Run all validations
      const foreignKeyIssues = await this.validateForeignKeys();
      const consistencyIssues = await this.validateDataConsistency();
      const dataTypeIssues = await this.validateDataTypes();
      
      // Combine all issues
      results.issues = [
        ...foreignKeyIssues,
        ...consistencyIssues,
        ...dataTypeIssues
      ];
      
      // Determine overall success
      results.success = results.issues.length === 0;
      
    } catch (error) {
      results.success = false;
      results.issues.push(`Validation process failed: ${error.message}`);
    }
    
    return results;
  }

  /**
   * Print validation report
   */
  printReport(results) {
    console.log('\n' + '='.repeat(60));
    console.log('📋 DATABASE VALIDATION REPORT');
    console.log('='.repeat(60));
    
    console.log(`🕐 Timestamp: ${results.timestamp}`);
    console.log(`✅ Overall Status: ${results.success ? 'PASSED' : 'FAILED'}`);
    
    if (results.stats) {
      console.log('\n📊 Database Statistics:');
      Object.entries(results.stats).forEach(([key, value]) => {
        if (typeof value === 'object') {
          console.log(`  ${key}:`);
          Object.entries(value).forEach(([subKey, subValue]) => {
            console.log(`    ${subKey}: ${subValue}`);
          });
        } else {
          console.log(`  ${key}: ${value}`);
        }
      });
    }
    
    if (results.issues.length > 0) {
      console.log('\n⚠️  Issues Found:');
      results.issues.forEach((issue, index) => {
        console.log(`  ${index + 1}. ${issue}`);
      });
    } else {
      console.log('\n✅ No issues found - database validation passed!');
    }
    
    console.log('\n' + '='.repeat(60));
  }
}

// CLI usage
if (import.meta.url === `file://${process.argv[1]}`) {
  const databaseUrl = process.env.DATABASE_URL_PROD || process.env.DATABASE_URL;
  
  if (!databaseUrl) {
    console.error('❌ DATABASE_URL_PROD or DATABASE_URL must be set');
    process.exit(1);
  }
  
  const validator = new DatabaseValidator(databaseUrl);
  
  validator.validate()
    .then((results) => {
      validator.printReport(results);
      return validator.close();
    })
    .then(() => {
      process.exit(0);
    })
    .catch((error) => {
      console.error('\n❌ Validation failed:', error.message);
      validator.close().then(() => process.exit(1));
    });
}

export default DatabaseValidator;