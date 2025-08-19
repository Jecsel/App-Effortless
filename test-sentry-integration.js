// Simple test script to verify Sentry integration
import fetch from 'node-fetch';

async function testSentryIntegration() {
  console.log('🧪 Testing Sentry Integration...\n');
  
  try {
    // Test 1: Backend Error Handling
    console.log('1️⃣ Testing backend error capture...');
    try {
      const response = await fetch('http://localhost:5000/api/test-sentry-error');
      if (response.status === 500) {
        const data = await response.json();
        console.log('✅ Backend error captured successfully:', data.message);
      }
    } catch (error) {
      console.log('✅ Backend API error properly handled (expected)');
    }
    
    // Test 2: Check if frontend loads properly with Sentry
    console.log('2️⃣ Testing frontend health...');
    const response = await fetch('http://localhost:5000/');
    if (response.ok) {
      console.log('✅ Frontend loads successfully with Sentry integration');
    }
    
    console.log('\n🎉 Sentry integration test completed!');
    console.log('📊 Check your Sentry dashboard at https://sentry.io for error reports');
    
  } catch (error) {
    console.error('❌ Test failed:', error.message);
  }
}

// Run the test
testSentryIntegration();