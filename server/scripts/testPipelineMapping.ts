import { pipelineMappingService } from '../services/pipelineMappingService';
import { db } from '../db';
import { meetings } from '../../shared/schema';
import { like } from 'drizzle-orm';

async function main() {
  console.log('🧪 Testing Pipeline Mapping with Real TradieVA Meeting Titles...\n');
  
  // Get some real meeting titles from the database
  const sampleMeetings = await db.select({
    id: meetings.id,
    title: meetings.title
  })
  .from(meetings)
  .where(like(meetings.title, '%TradieVA%'))
  .limit(10);

  console.log(`Found ${sampleMeetings.length} TradieVA meetings to test:\n`);

  for (const meeting of sampleMeetings) {
    const mapping = await pipelineMappingService.findPipelineMapping(meeting.title);
    
    if (mapping) {
      console.log(`✅ "${meeting.title}"`);
      console.log(`   → Pipeline Stage: ${mapping.pipelineStage}`);
      console.log(`   → Confidence: ${mapping.confidence}%`);
      console.log(`   → Status: ${mapping.opportunityStatus}`);
      console.log(`   → Pattern: ${mapping.meetingTitlePattern}\n`);
    } else {
      console.log(`❌ "${meeting.title}"`);
      console.log(`   → No mapping found\n`);
    }
  }

  // Test custom meeting titles
  console.log('🔍 Testing Custom Meeting Title Patterns:\n');
  
  const testTitles = [
    'TradieVA Strategy Session - John Doe',
    'TradieVA Follow Up - Jane Smith',  
    'TradieVA Kick-off Meeting - ACME Corp',
    'Email Implementation Session - TradieVA',
    'Client Interview - TradieVA Position',
    'TradieVA Debrief - Q4 Review',
    'Random Meeting - No Pattern'
  ];

  for (const title of testTitles) {
    const mapping = await pipelineMappingService.findPipelineMapping(title);
    
    if (mapping) {
      console.log(`✅ "${title}" → ${mapping.pipelineStage} (${mapping.confidence}%)`);
    } else {
      console.log(`❌ "${title}" → No mapping found`);
    }
  }

  console.log('\n📊 Pipeline Mapping Summary:');
  const allMappings = await pipelineMappingService.getAllMappings();
  console.log(`Total active mappings: ${allMappings.length}`);
  
  for (const mapping of allMappings) {
    console.log(`  - "${mapping.meetingTitlePattern}" → ${mapping.pipelineStage} (${mapping.confidence}%)`);
  }

  process.exit(0);
}

main().catch(error => {
  console.error('❌ Error testing pipeline mapping:', error);
  process.exit(1);
});