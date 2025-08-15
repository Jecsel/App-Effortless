import { meetingCleanupService } from './server/services/meetingCleanupService';
import { db } from './server/db';
import { meetings } from './shared/schema';
import { sql } from 'drizzle-orm';

async function testCleanup() {
  console.log('🔍 Testing Meeting Cleanup Service\n');
  console.log('=' .repeat(50));
  
  // Get initial statistics
  console.log('\n📊 Initial Meeting Statistics:');
  const initialStats = await meetingCleanupService.getValidationStats();
  console.log(initialStats);
  
  // Check for old meetings
  const oldMeetingsQuery = await db.select({
    count: sql<number>`count(*)::int`
  })
  .from(meetings)
  .where(sql`start_time < now() - interval '90 days'`);
  
  console.log(`\n📅 Meetings older than 90 days: ${oldMeetingsQuery[0].count}`);
  
  // Run cleanup
  console.log('\n🧹 Running cleanup routine...');
  await meetingCleanupService.runCleanup();
  
  // Get final statistics
  console.log('\n📊 Final Meeting Statistics:');
  const finalStats = await meetingCleanupService.getValidationStats();
  console.log(finalStats);
  
  // Show improvements
  console.log('\n✨ Improvements:');
  if (initialStats && finalStats) {
    const archived = (finalStats.archived || 0) - (initialStats.archived || 0);
    const expired = (finalStats.expired || 0) - (initialStats.expired || 0);
    
    console.log(`  - Archived ${archived} old meetings`);
    console.log(`  - Marked ${expired} meetings as expired`);
    console.log(`  - Active meetings remaining: ${finalStats.active || 0}`);
  }
  
  console.log('\n✅ Cleanup test completed!');
  console.log('=' .repeat(50));
  
  process.exit(0);
}

testCleanup().catch(error => {
  console.error('❌ Test failed:', error);
  process.exit(1);
});