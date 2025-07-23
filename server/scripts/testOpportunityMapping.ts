import { opportunityMappingService } from '../services/opportunityMappingService';
import { db } from '../db';
import { meetings, meetingClientLinks } from '../../shared/schema';
import { eq } from 'drizzle-orm';

async function main() {
  console.log('🎯 Testing Comprehensive Opportunity Mapping System...\n');

  // Get some meetings with existing contact links to test
  const testMeetings = await db.select({
    id: meetings.id,
    title: meetings.title,
    startTime: meetings.startTime
  })
  .from(meetings)
  .innerJoin(meetingClientLinks, eq(meetings.id, meetingClientLinks.meetingId))
  .limit(5);

  console.log(`Found ${testMeetings.length} meetings with contact links to test:\n`);

  // Test individual meetings
  for (const meeting of testMeetings) {
    console.log(`🔍 Testing Meeting: "${meeting.title}" (ID: ${meeting.id})`);
    
    const result = await opportunityMappingService.mapMeetingToOpportunities(meeting.id);
    
    console.log(`   Method: ${result.method}`);
    console.log(`   Success: ${result.success}`);
    console.log(`   Confidence: ${result.confidence}%`);
    console.log(`   Mappings: ${result.mappings.length}`);
    console.log(`   Message: ${result.message}`);
    
    if (result.mappings.length > 0) {
      result.mappings.forEach((mapping, index) => {
        console.log(`   Mapping ${index + 1}:`);
        console.log(`     - Stage: ${mapping.meetingStage}`);
        console.log(`     - Method: ${mapping.matchMethod}`);
        console.log(`     - Impact: ${mapping.impactType}`);
        console.log(`     - Notes: ${mapping.outcomeNotes}`);
      });
    }
    console.log('');
  }

  // Test bulk processing
  console.log('📊 Testing Bulk Opportunity Mapping...\n');
  const bulkResults = await opportunityMappingService.processMeetingsForOpportunityMapping(10);
  
  console.log(`Bulk Processing Results:`);
  console.log(`- Processed: ${bulkResults.processed} meetings`);
  console.log(`- Successfully Mapped: ${bulkResults.mapped} meetings`);
  console.log(`- Unmapped: ${bulkResults.unmapped} meetings`);
  console.log(`- Errors: ${bulkResults.errors.length}`);

  if (bulkResults.errors.length > 0) {
    console.log('\n❌ Errors encountered:');
    bulkResults.errors.forEach(error => console.log(`  - ${error}`));
  }

  console.log('\n📈 Success Summary:');
  console.log(`- Pipeline Mappings: ${bulkResults.results.filter(r => r.method === 'pipeline_mapping' && r.success).length}`);
  console.log(`- Calendar Links: ${bulkResults.results.filter(r => r.method === 'calendar_link' && r.success).length}`);
  console.log(`- Contact+Date: ${bulkResults.results.filter(r => r.method === 'contact_date' && r.success).length}`);

  const averageConfidence = bulkResults.results
    .filter(r => r.success)
    .reduce((sum, r) => sum + r.confidence, 0) / bulkResults.results.filter(r => r.success).length;

  console.log(`- Average Confidence: ${Math.round(averageConfidence)}%`);

  console.log('\n✅ Opportunity Mapping Test Complete!');
  process.exit(0);
}

main().catch(error => {
  console.error('❌ Error testing opportunity mapping:', error);
  process.exit(1);
});