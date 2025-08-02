import { db } from './dist/server/db.js';
import { sql } from 'drizzle-orm';

async function checkColumns() {
  try {
    const result = await db.execute(sql`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'shared_analysis_workflow_submissions' 
      AND column_name IN ('talent_work_hours', 'talent_work_timezone')
    `);
    
    console.log('Found columns:', result.rows);
    
    if (result.rows.length === 0) {
      console.log('\nColumns not found. Adding them now...');
      
      // Add the columns
      await db.execute(sql`
        ALTER TABLE shared_analysis_workflow_submissions 
        ADD COLUMN IF NOT EXISTS talent_work_hours TEXT,
        ADD COLUMN IF NOT EXISTS talent_work_timezone TEXT
      `);
      
      console.log('Columns added successfully!');
    } else {
      console.log('\nColumns already exist!');
    }
  } catch (error) {
    console.error('Error:', error);
  } finally {
    process.exit(0);
  }
}

checkColumns();
