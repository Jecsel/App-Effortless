import { pipelineMappingService } from '../services/pipelineMappingService';

async function main() {
  console.log('🚀 Initializing pipeline mappings...');
  
  try {
    const mappings = await pipelineMappingService.initializeDefaultMappings();
    console.log(`✅ Pipeline mappings initialized: ${mappings.length} mappings created`);
    
    // Test mapping functionality with a sample
    console.log('\n🧪 Testing pipeline mapping...');
    const testResults = await pipelineMappingService.processMeetingsForPipelineMapping(10);
    
    console.log('\n📊 Pipeline Mapping Results:');
    console.log(`- Processed: ${testResults.processed} meetings`);
    console.log(`- Mapped: ${testResults.mapped} meetings`);
    console.log(`- Unmapped: ${testResults.unmapped} meetings`);
    
    if (testResults.errors.length > 0) {
      console.log('\n❌ Errors:');
      testResults.errors.forEach(error => console.log(`  - ${error}`));
    }
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error initializing pipeline mappings:', error);
    process.exit(1);
  }
}

main();