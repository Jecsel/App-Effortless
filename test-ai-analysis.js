import axios from 'axios';

async function testAIAnalysis() {
  try {
    console.log('=== TESTING AI PASSION ANALYSIS ===\n');
    
    // Get the current data to see existing analysis
    const stepResponse = await axios.get('http://localhost:5000/api/shared-workflow/990f461cec685f56885a7c25f69929c39b83a0860e984b56c79f36f188936292/step/1/data');
    
    console.log('Current Passions Field:');
    console.log(stepResponse.data.stepData.passions);
    console.log('\nCurrent Metadata:');
    console.log(JSON.stringify(stepResponse.data.metadata, null, 2));
    
    // Reset the passions field to empty to trigger AI analysis
    console.log('\n=== RESETTING PASSIONS FIELD ===');
    
    await axios.post('http://localhost:5000/api/shared-workflow/990f461cec685f56885a7c25f69929c39b83a0860e984b56c79f36f188936292/step/1/autosave', {
      passions: '' // Empty the field
    });
    
    console.log('Passions field reset to empty.');
    
    // Now call the step data endpoint again to trigger auto-analysis
    console.log('\n=== TRIGGERING AUTO-ANALYSIS ===');
    
    const newStepResponse = await axios.get('http://localhost:5000/api/shared-workflow/990f461cec685f56885a7c25f69929c39b83a0860e984b56c79f36f188936292/step/1/data');
    
    console.log('\nNEW Passions Field:');
    console.log(newStepResponse.data.stepData.passions);
    console.log('\nNEW Metadata:');
    console.log(JSON.stringify(newStepResponse.data.metadata, null, 2));
    
  } catch (error) {
    console.error('Test failed:', error.response?.data || error.message);
  }
}

testAIAnalysis();