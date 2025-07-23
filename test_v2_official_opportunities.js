// Test the official v2 opportunities API endpoint from documentation
import https from 'https';

const testOfficialV2 = async () => {
  const accessToken = process.env.GHL_ACCESS_TOKEN;
  const locationId = process.env.GHL_LOCATION_ID;
  
  if (!accessToken || !locationId) {
    console.log('❌ Missing GHL_ACCESS_TOKEN or GHL_LOCATION_ID');
    return;
  }
  
  // Official v2 API base URL from documentation
  const v2BaseUrl = 'https://services.leadconnectorhq.com';
  const headers = {
    'Authorization': `Bearer ${accessToken}`,
    'Version': '2021-07-28',
    'Content-Type': 'application/json'
  };
  
  const testEndpoint = async (url, method) => {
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
              opportunityCount: result.opportunities?.length || result.data?.length || 0,
              responseKeys: Object.keys(result || {})
            });
          } catch (e) {
            resolve({
              method,
              status: res.statusCode,
              success: false,
              error: `Parse error: ${data.substring(0, 200)}`,
              rawResponse: data.substring(0, 500)
            });
          }
        });
      });
      
      req.on('error', (error) => {
        resolve({
          method,
          success: false,
          error: error.message
        });
      });
      
      req.setTimeout(10000, () => {
        req.destroy();
        resolve({
          method,
          success: false,
          error: 'Timeout'
        });
      });
      
      req.end();
    });
  };
  
  console.log(`🧪 Testing Official v2 Opportunities API`);
  console.log(`📖 Reference: https://highlevel.stoplight.io/docs/integrations/31798edaafcba-get-opportunity`);
  console.log(`🔑 Token: ${accessToken.substring(0, 30)}...`);
  console.log(`📍 Location: ${locationId}`);
  console.log('');
  
  // Test the official v2 endpoints from documentation
  const officialEndpoints = [
    {
      url: `${v2BaseUrl}/opportunities`,
      method: 'GET /opportunities (basic v2)'
    },
    {
      url: `${v2BaseUrl}/opportunities?locationId=${locationId}`,
      method: 'GET /opportunities?locationId (v2)'
    },
    {
      url: `${v2BaseUrl}/opportunities?locationId=${locationId}&limit=10`,
      method: 'GET /opportunities with limit (v2)'
    },
    {
      url: `${v2BaseUrl}/opportunities?locationId=${locationId}&startAfter=2024-01-01`,
      method: 'GET /opportunities with date filter (v2)'
    }
  ];
  
  for (const endpoint of officialEndpoints) {
    console.log(`🔍 Testing: ${endpoint.method}`);
    console.log(`   URL: ${endpoint.url}`);
    
    const result = await testEndpoint(endpoint.url, endpoint.method);
    
    if (result.success) {
      console.log(`✅ SUCCESS - Status: ${result.status}`);
      console.log(`   Opportunities found: ${result.opportunityCount}`);
      console.log(`   Response keys: ${result.responseKeys.join(', ')}`);
      
      if (result.data && result.data.opportunities && result.data.opportunities.length > 0) {
        const sample = result.data.opportunities[0];
        console.log(`   Sample opportunity fields: ${Object.keys(sample).join(', ')}`);
      }
    } else {
      console.log(`❌ FAILED - Status: ${result.status || 'N/A'}`);
      console.log(`   Error: ${result.error}`);
      
      // Check if it's a scope/permission issue
      if (result.status === 401) {
        console.log(`   🔒 AUTHENTICATION ISSUE - Token may lack required scopes`);
      } else if (result.status === 403) {
        console.log(`   🚫 AUTHORIZATION ISSUE - Missing opportunities.readonly scope`);
      } else if (result.status === 404) {
        console.log(`   ❓ ENDPOINT NOT FOUND - May not be available in current API version`);
      }
    }
    console.log('');
  }
  
  // Also test if we can get a specific opportunity (if we had an ID)
  console.log('🔍 Testing specific opportunity endpoint structure');
  console.log('   Note: This would be GET /opportunities/{opportunityId} if we had an ID');
  console.log('');
  
  // Test pipeline endpoint which might be related
  const pipelineResult = await testEndpoint(`${v2BaseUrl}/locations/${locationId}/pipelines`, 'GET /locations/{locationId}/pipelines');
  if (pipelineResult.success) {
    console.log(`✅ PIPELINES ACCESSIBLE - This might help with opportunity mapping`);
    console.log(`   Response keys: ${pipelineResult.responseKeys.join(', ')}`);
  } else {
    console.log(`❌ PIPELINES NOT ACCESSIBLE - Status: ${pipelineResult.status}`);
  }
};

testOfficialV2().catch(console.error);