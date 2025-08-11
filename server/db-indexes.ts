import { db } from "./db";
import { sql } from "drizzle-orm";

// Function to create database indexes for improved performance
export async function createPerformanceIndexes() {
  try {
    console.log("Creating database indexes for improved performance...");
    
    // Index for meetings table
    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS idx_meetings_user_id_start_time 
      ON meetings(user_id, start_time DESC)
    `);
    
    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS idx_meetings_zoom_meeting_id 
      ON meetings(zoom_meeting_id)
    `);
    
    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS idx_meetings_start_time 
      ON meetings(start_time DESC)
    `);
    
    // Index for transcripts table
    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS idx_transcripts_meeting_id 
      ON transcripts(meeting_id)
    `);
    
    // Index for analyses table
    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS idx_analyses_meeting_id 
      ON analyses(meeting_id)
    `);
    
    // Index for sales_analyses table
    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS idx_sales_analyses_meeting_id 
      ON sales_analyses(meeting_id)
    `);
    
    // Index for shared_analysis_data table
    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS idx_shared_analysis_meeting_id 
      ON shared_analysis_data(meeting_id)
    `);
    
    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS idx_shared_analysis_share_id 
      ON shared_analysis_data(share_id)
    `);
    
    // Index for analysis_share_links table
    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS idx_share_links_share_id 
      ON analysis_share_links(share_id)
    `);
    
    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS idx_share_links_expires_at 
      ON analysis_share_links(expires_at)
    `);
    
    // Index for sync_history table
    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS idx_sync_history_sync_type_status 
      ON sync_history(sync_type, status, sync_date DESC)
    `);
    
    // Index for ghl_contacts table
    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS idx_ghl_contacts_email 
      ON ghl_contacts(email)
    `);
    
    await db.execute(sql`
      CREATE INDEX IF NOT EXISTS idx_ghl_contacts_ghl_id 
      ON ghl_contacts(ghl_id)
    `);
    
    console.log("Database indexes created successfully!");
    return true;
  } catch (error) {
    console.error("Error creating database indexes:", error);
    return false;
  }
}

// Call this function on server startup
export async function initializePerformanceOptimizations() {
  await createPerformanceIndexes();
}