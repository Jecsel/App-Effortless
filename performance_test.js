// Simple performance test for virtual scrolling

// Test the batch API performance
async function testBatchAPI() {
  const start = Date.now();
  
  try {
    const response = await fetch('http://localhost:5000/api/batch/meetings/links?meetingIds=1706&meetingIds=1893&meetingIds=1919&meetingIds=1920&meetingIds=1791&meetingIds=1792&meetingIds=1793&meetingIds=1794&meetingIds=1664&meetingIds=1707');
    const data = await response.json();
    
    const end = Date.now();
    const duration = end - start;
    
    console.log(`✅ Batch API Test Results:`);
    console.log(`   - Request time: ${duration}ms`);
    console.log(`   - Items returned: ${Object.keys(data).length}`);
    console.log(`   - Status: ${response.status}`);
    console.log(`   - Data structure valid: ${data && typeof data === 'object'}`);
    
    return { duration, itemCount: Object.keys(data).length, success: response.ok };
  } catch (error) {
    console.error('❌ Batch API test failed:', error.message);
    return { duration: -1, itemCount: 0, success: false };
  }
}

// Test meeting list API performance
async function testMeetingsAPI() {
  const start = Date.now();
  
  try {
    const response = await fetch('http://localhost:5000/api/meetings/1');
    const data = await response.json();
    
    const end = Date.now();
    const duration = end - start;
    
    console.log(`✅ Meetings API Test Results:`);
    console.log(`   - Request time: ${duration}ms`);
    console.log(`   - Meetings returned: ${data.length}`);
    console.log(`   - Status: ${response.status}`);
    console.log(`   - Average per meeting: ${(duration / data.length).toFixed(2)}ms`);
    
    return { duration, itemCount: data.length, success: response.ok };
  } catch (error) {
    console.error('❌ Meetings API test failed:', error.message);
    return { duration: -1, itemCount: 0, success: false };
  }
}

// Run performance tests
async function runTests() {
  console.log('🚀 Running Performance Tests for Virtual Scrolling System\n');
  
  const meetingsResult = await testMeetingsAPI();
  console.log('');
  const batchResult = await testBatchAPI();
  
  console.log('\n📊 Performance Summary:');
  console.log(`   - Meetings API: ${meetingsResult.success ? '✅ PASS' : '❌ FAIL'} (${meetingsResult.duration}ms)`);
  console.log(`   - Batch API: ${batchResult.success ? '✅ PASS' : '❌ FAIL'} (${batchResult.duration}ms)`);
  console.log(`   - Total meetings: ${meetingsResult.itemCount}`);
  console.log(`   - Performance: ${meetingsResult.duration < 3000 ? '✅ GOOD' : '⚠️ SLOW'}`);
  
  // Virtual scrolling benefits calculation
  if (meetingsResult.success) {
    const virtualScrollingBenefit = meetingsResult.itemCount > 100 ? 
      `Virtual scrolling renders only 8 rows vs ${meetingsResult.itemCount} total (${(((meetingsResult.itemCount - 8) / meetingsResult.itemCount) * 100).toFixed(1)}% reduction)` :
      'Small dataset - virtual scrolling provides minimal benefit';
    
    console.log(`   - Virtual scrolling benefit: ${virtualScrollingBenefit}`);
  }
}

runTests().catch(console.error);