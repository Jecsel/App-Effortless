// Test script to verify Step 3 prompts are configured correctly
import { promptService } from '../services/promptService';
import { db } from '../db';
import { analysisPrompts } from '../../shared/schema';
import { eq } from 'drizzle-orm';

async function testStep3Prompts() {
  console.log('Testing Step 3 Prompt Configuration...\n');
  
  // Define all Step 3 prompts that should exist
  const step3PromptKeys = [
    'current_challenges',
    'goals_12_months',
    'time_allocation',
    'team_structure',
    'busy_impact',
    'current_tools',
    'process_improvements',
    'efficiency_metrics',
    'workflow_optimization',
    'technology_gaps',
    'resource_constraints',
    'performance_bottlenecks',
    'communication_gaps',
    'vendor_management',
    'customer_touchpoints',
    'quality_control',
    'data_management'
  ];
  
  console.log(`Total Step 3 prompts to verify: ${step3PromptKeys.length}\n`);
  
  // Check each prompt in the database
  let foundCount = 0;
  let missingPrompts: string[] = [];
  
  for (const promptKey of step3PromptKeys) {
    const prompt = await db
      .select()
      .from(analysisPrompts)
      .where(eq(analysisPrompts.promptKey, promptKey))
      .limit(1);
    
    if (prompt.length > 0) {
      console.log(`✅ Found: ${promptKey}`);
      foundCount++;
    } else {
      console.log(`❌ Missing: ${promptKey}`);
      missingPrompts.push(promptKey);
    }
  }
  
  console.log('\n=== Summary ===');
  console.log(`Found: ${foundCount}/${step3PromptKeys.length} prompts`);
  
  if (missingPrompts.length > 0) {
    console.log('\nMissing prompts:');
    missingPrompts.forEach(p => console.log(`  - ${p}`));
  } else {
    console.log('\n🎉 All Step 3 prompts are configured in the database!');
  }
  
  // Test fetching prompts with variables
  console.log('\n=== Testing Prompt Service ===');
  const testTranscript = 'This is a test transcript for prompt variables.';
  
  for (const promptKey of step3PromptKeys.slice(0, 3)) {
    const promptContent = await promptService.getPromptWithVariables(promptKey, {
      transcriptText: testTranscript
    });
    
    if (promptContent) {
      console.log(`✅ Fetched ${promptKey}: ${promptContent.substring(0, 50)}...`);
    } else {
      console.log(`❌ Failed to fetch ${promptKey}`);
    }
  }
  
  console.log('\n✨ Test complete!');
  process.exit(0);
}

testStep3Prompts().catch(error => {
  console.error('Error testing prompts:', error);
  process.exit(1);
});