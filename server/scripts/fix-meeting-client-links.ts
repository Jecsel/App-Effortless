#!/usr/bin/env tsx

/**
 * Migration script to fix meeting_client_links table
 * The table incorrectly stores database row IDs instead of actual GHL Contact IDs
 */

import { db } from '../db';
import { sql } from 'drizzle-orm';

async function fixMeetingClientLinks() {
  console.log('🔧 Starting meeting_client_links fix...');
  
  try {
    // First, let's see how many incorrect records we have
    // In PostgreSQL, the column is integer, so we need to cast it to text for pattern matching
    const incorrectRecords = await db.execute(sql`
      SELECT 
        mcl.id,
        mcl.meeting_id,
        mcl.ghl_contact_id as stored_value,
        gc.id as db_row_id,
        gc.ghl_contact_id as correct_ghl_id
      FROM meeting_client_links mcl
      INNER JOIN ghl_contacts gc ON mcl.ghl_contact_id::text = gc.id::text
      WHERE mcl.ghl_contact_id::text ~ '^[0-9]+$' -- Only numeric values (likely database IDs)
    `);
    
    console.log(`Found ${incorrectRecords.rows.length} records with incorrect IDs to fix`);
    
    if (incorrectRecords.rows.length === 0) {
      console.log('✅ No records need fixing!');
      return;
    }
    
    // Fix each incorrect record
    for (const record of incorrectRecords.rows) {
      console.log(`Fixing record ${record.id}: ${record.stored_value} -> ${record.correct_ghl_id}`);
      
      await db.execute(sql`
        UPDATE meeting_client_links 
        SET ghl_contact_id = ${record.correct_ghl_id}
        WHERE id = ${record.id}
      `);
    }
    
    console.log(`✅ Fixed ${incorrectRecords.rows.length} records`);
    
    // Verify the fix
    const remainingIncorrect = await db.execute(sql`
      SELECT COUNT(*) as count
      FROM meeting_client_links mcl
      WHERE mcl.ghl_contact_id::text ~ '^[0-9]+$' -- Only numeric values
        AND NOT EXISTS (
          SELECT 1 FROM ghl_contacts gc 
          WHERE gc.ghl_contact_id = mcl.ghl_contact_id::text
        )
    `);
    
    const count = parseInt(remainingIncorrect.rows[0].count);
    if (count > 0) {
      console.warn(`⚠️ Warning: ${count} records still have numeric IDs that don't match any GHL contact`);
    } else {
      console.log('✅ All meeting_client_links now have valid GHL Contact IDs');
    }
    
  } catch (error) {
    console.error('❌ Error fixing meeting_client_links:', error);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

// Run the migration
fixMeetingClientLinks();