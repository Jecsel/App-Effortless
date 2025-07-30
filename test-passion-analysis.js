import axios from 'axios';

async function testPassionAnalysis() {
  try {
    // Get the meeting transcript
    const transcriptResponse = await axios.get('http://localhost:5000/api/transcripts/1662');
    const transcript = transcriptResponse.data.rawText;
    
    console.log('=== TRANSCRIPT SAMPLE ===');
    console.log(transcript.substring(0, 500) + '...\n');
    
    // Test the step data endpoint directly
    const stepResponse = await axios.get('http://localhost:5000/api/shared-workflow/990f461cec685f56885a7c25f69929c39b83a0860e984b56c79f36f188936292/step/1/data');
    
    console.log('=== CURRENT STEP DATA ===');
    console.log('Passions field:', stepResponse.data.stepData.passions);
    console.log('Metadata:', JSON.stringify(stepResponse.data.metadata, null, 2));
    
    // Test direct AI analysis
    try {
      const aiResponse = await axios.post('http://localhost:5000/api/shared-workflow/990f461cec685f56885a7c25f69929c39b83a0860e984b56c79f36f188936292/step/1/ai-analysis');
      console.log('\n=== AI ANALYSIS RESULT ===');
      console.log(JSON.stringify(aiResponse.data, null, 2));
    } catch (error) {
      console.log('\n=== AI ANALYSIS ERROR ===');
      console.log('Error:', error.response?.data || error.message);
    }
    
  } catch (error) {
    console.error('Test failed:', error.response?.data || error.message);
  }
}

testPassionAnalysis();