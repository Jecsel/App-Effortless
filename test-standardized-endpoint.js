// Test script for standardized analysis endpoints

async function testStandardizedEndpoint() {
  const baseUrl = 'http://localhost:5000/api/shared-analysis-workflow';
  
  // Use a test token - you'll need to replace this with a valid token
  const testToken = 'test-token-123';
  
  try {
    console.log('Testing standardized analysis endpoint...\n');
    
    // Test 1: Get standardized format directly
    console.log('1. Testing GET /:token/standardized-analysis');
    const response1 = await fetch(`${baseUrl}/${testToken}/standardized-analysis`);
    const data1 = await response1.json();
    
    if (response1.status === 404) {
      console.log('  ❌ Share link not found (expected for test token)');
      console.log('  Response:', data1.message);
    } else if (response1.ok) {
      console.log('  ✅ Endpoint works!');
      console.log('  Steps found:', data1.data?.steps?.length || 0);
    } else {
      console.log('  ❌ Error:', data1.message);
    }
    
    // Test 2: Test comprehensive analysis with standardized format
    console.log('\n2. Testing POST /:token/analyze-comprehensive with standardizedFormat flag');
    const response2 = await fetch(`${baseUrl}/${testToken}/analyze-comprehensive`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        progressive: false,
        standardizedFormat: true 
      })
    });
    const data2 = await response2.json();
    
    if (response2.status === 404) {
      console.log('  ❌ Share link not found (expected for test token)');
      console.log('  Response:', data2.message);
    } else if (response2.ok) {
      console.log('  ✅ Endpoint works!');
      console.log('  Has standardized data:', !!data2.data?.standardized);
      if (data2.data?.standardized) {
        console.log('  Steps in standardized format:', data2.data.standardized.steps?.length || 0);
      }
    } else {
      console.log('  ❌ Error:', data2.message);
    }
    
    console.log('\n✅ Endpoint structure test complete!');
    console.log('Note: Use a real share token to test with actual data.');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

// Run the test
testStandardizedEndpoint();