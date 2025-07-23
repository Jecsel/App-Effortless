// Test opportunities API with confirmed scopes
import https from 'https';

const testWithConfirmedScopes = async () => {
  const accessToken = process.env.GHL_ACCESS_TOKEN;
  const locationId = process.env.GHL_LOCATION_ID;
  
  if (!accessToken || !locationId) {
    console.log('❌ Missing GHL_ACCESS_TOKEN or GHL_LOCATION_ID');
    return;
  }
  
  console.log(`🧪 Testing Opportunities API (Scopes Confirmed)`);
  console.log(`🔑 Token: ${accessToken.substring(0, 30)}...`);
  console.log(`📍 Location: ${locationId}`);
  console.log('✅ Confirmed scopes: View Opportunities, Edit Opportunities');
  console.log('');
  
  const testEndpoint = async (url, method, headers) => {
    return new Promise((resolve) => {
      const req = https.request(url, { headers, method: 'GET' }, (res) => {
        let data = '';
        res.on('data', (chunk) => data += chunk);
        res.on('end', () => {
          try {
            const result = JSON.parse(data);
            resolve({
              method,
              status: res.statusCode,
              success: res.statusCode === 200,
              data: result,
              headers: res.headers,
              responseKeys: Object.keys(result || {})
            });
          } catch (e) {
            resolve({
              method,
              status: res.statusCode,
              success: false,
              error: data.substring(0, 300),
              headers: res.headers
            });
          }
        });
      });
      
      req.on('error', (error) => {
        resolve({ method, success: false, error: error.message });
      });
      
      req.setTimeout(10000, () => {
        req.destroy();
        resolve({ method, success: false, error: 'Timeout' });
      });
      
      req.end();
    });
  };
  
  // Test different API versions and header combinations
  const tests = [
    {
      url: `https://services.leadconnectorhq.com/opportunities?locationId=${locationId}`,
      method: 'v2 API - Standard headers',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Version': '2021-07-28',
        'Content-Type': 'application/json'
      }
    },
    {
      url: `https://services.leadconnectorhq.com/opportunities?locationId=${locationId}`,
      method: 'v2 API - No Version header',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      }
    },
    {
      url: `https://rest.gohighlevel.com/v2/opportunities?locationId=${locationId}`,
      method: 'Alternative v2 base URL',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      }
    },
    {
      url: `https://services.leadconnectorhq.com/opportunities`,
      method: 'v2 API - No location filter',
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Version': '2021-07-28',
        'Content-Type': 'application/json'
      }
    }
  ];
  
  for (const test of tests) {
    console.log(`🔍 Testing: ${test.method}`);
    console.log(`   URL: ${test.url}`);
    
    const result = await testEndpoint(test.url, test.method, test.headers);
    
    if (result.success) {
      console.log(`✅ SUCCESS - Status: ${result.status}`);
      console.log(`   Response keys: ${result.responseKeys.join(', ')}`);
      
      if (result.data && result.data.opportunities) {
        console.log(`   Found ${result.data.opportunities.length} opportunities`);
        if (result.data.opportunities.length > 0) {
          const sample = result.data.opportunities[0];
          console.log(`   Sample opportunity: ${Object.keys(sample).join(', ')}`);
        }
      }
    } else {
      console.log(`❌ FAILED - Status: ${result.status}`);
      console.log(`   Error: ${result.error}`);
      
      // Check for specific error patterns
      if (result.error && result.error.toLowerCase().includes('unauthorized')) {
        console.log(`   🔒 SCOPE ISSUE: Token may not have proper opportunities scope`);
      } else if (result.error && result.error.toLowerCase().includes('forbidden')) {
        console.log(`   🚫 PERMISSION ISSUE: API access denied`);
      } else if (result.status === 404) {
        console.log(`   ❓ ENDPOINT ISSUE: API endpoint may not exist or be available`);
      }
    }
    console.log('');
  }
  
  // Test if we can at least list available API endpoints
  console.log('🔍 Testing API discovery...');
  const discoveryResult = await testEndpoint(
    `https://services.leadconnectorhq.com/`,
    'API Root Discovery',
    {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    }
  );
  
  if (discoveryResult.success) {
    console.log(`✅ API ROOT ACCESSIBLE`);
    console.log(`   Available endpoints info: ${discoveryResult.responseKeys.join(', ')}`);
  }
};

testWithConfirmedScopes().catch(console.error);