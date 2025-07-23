// Test the correct v2 API URL from research findings
import https from 'https';

const testCorrectV2URL = async () => {
  const accessToken = process.env.GHL_ACCESS_TOKEN;
  const locationId = process.env.GHL_LOCATION_ID;
  
  if (!accessToken || !locationId) {
    console.log('❌ Missing GHL_ACCESS_TOKEN or GHL_LOCATION_ID');
    return;
  }
  
  console.log(`🧪 Testing CORRECT v2 API URLs`);
  console.log(`📖 Research: Use https://rest.gohighlevel.com/v2/ for all API v2 calls`);
  console.log(`🔑 Token: ${accessToken.substring(0, 30)}...`);
  console.log(`📍 Location: ${locationId}`);
  console.log('');
  
  const testEndpoint = async (url, method) => {
    return new Promise((resolve) => {
      const req = https.request(url, { 
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json'
        }, 
        method: 'GET' 
      }, (res) => {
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
              error: data.substring(0, 500)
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
  
  // Test the CORRECT v2 API URLs from research
  const correctV2Tests = [
    {
      url: `https://rest.gohighlevel.com/v2/opportunities?locationId=${locationId}`,
      method: 'CORRECT v2 URL: /v2/opportunities'
    },
    {
      url: `https://rest.gohighlevel.com/v2/opportunities?locationId=${locationId}&limit=10`,
      method: 'CORRECT v2 URL: /v2/opportunities with limit'
    },
    {
      url: `https://rest.gohighlevel.com/v2/locations/${locationId}`,
      method: 'Test location endpoint (should work)'
    },
    {
      url: `https://rest.gohighlevel.com/v2/contacts?locationId=${locationId}&limit=1`,
      method: 'Test contacts endpoint (should work)'
    }
  ];
  
  for (const test of correctV2Tests) {
    console.log(`🔍 Testing: ${test.method}`);
    console.log(`   URL: ${test.url}`);
    
    const result = await testEndpoint(test.url, test.method);
    
    if (result.success) {
      console.log(`✅ SUCCESS - Status: ${result.status}`);
      console.log(`   Opportunities found: ${result.opportunityCount}`);
      console.log(`   Response keys: ${result.responseKeys.join(', ')}`);
      
      if (result.data && result.data.opportunities && result.data.opportunities.length > 0) {
        const sample = result.data.opportunities[0];
        console.log(`   Sample opportunity fields: ${Object.keys(sample).join(', ')}`);
        console.log(`   🎯 OPPORTUNITIES API WORKING! Found real opportunity data`);
      }
    } else {
      console.log(`❌ FAILED - Status: ${result.status || 'N/A'}`);
      console.log(`   Error: ${result.error?.substring(0, 200) || 'Unknown error'}`);
      
      if (result.status === 401) {
        console.log(`   🔒 AUTH ISSUE: Token authentication failed`);
      } else if (result.status === 403) {
        console.log(`   🚫 SCOPE ISSUE: Missing required permissions`);
      } else if (result.status === 404) {
        console.log(`   ❓ NOT FOUND: Endpoint may not exist or be available`);
      }
    }
    console.log('');
  }
  
  // If opportunities work, test getting a specific contact's opportunities
  console.log('🎯 If opportunities API works, testing contact-specific queries...');
  
  // Get a test contact first
  const contactTest = await testEndpoint(
    `https://rest.gohighlevel.com/v2/contacts?locationId=${locationId}&limit=1`,
    'Get test contact'
  );
  
  if (contactTest.success && contactTest.data?.contacts?.length > 0) {
    const testContactId = contactTest.data.contacts[0].id;
    console.log(`   Using test contact: ${testContactId}`);
    
    const contactOpportunities = await testEndpoint(
      `https://rest.gohighlevel.com/v2/opportunities?locationId=${locationId}&contactId=${testContactId}`,
      'Contact-specific opportunities'
    );
    
    if (contactOpportunities.success) {
      console.log(`   ✅ CONTACT OPPORTUNITIES WORK! Found ${contactOpportunities.opportunityCount} opportunities`);
    } else {
      console.log(`   ❌ Contact opportunities failed: ${contactOpportunities.status}`);
    }
  }
};

testCorrectV2URL().catch(console.error);