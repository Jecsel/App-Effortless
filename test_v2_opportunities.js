// Test GHL v2 opportunities API endpoint
import https from 'https';

const testV2Endpoints = async () => {
  const contactId = 'ki0Vg71G5ZrL3ySyVfyq'; // Alex Cachia
  const accessToken = process.env.GHL_ACCESS_TOKEN;
  const locationId = process.env.GHL_LOCATION_ID;
  
  if (!accessToken || !locationId) {
    console.log('❌ Missing GHL_ACCESS_TOKEN or GHL_LOCATION_ID');
    return;
  }
  
  // v2 API uses different base URL
  const v2BaseUrl = 'https://rest.gohighlevel.com/v2';
  const headers = {
    'Authorization': `Bearer ${accessToken}`,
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
              opportunityCount: result.opportunities?.length || result.data?.length || 0
            });
          } catch (e) {
            resolve({
              method,
              status: res.statusCode,
              success: false,
              error: `Parse error: ${data.substring(0, 200)}`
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
  
  console.log(`🧪 Testing GHL V2 Opportunities API`);
  console.log(`📍 Location ID: ${locationId}`);
  console.log(`🔑 Access Token: ${accessToken.substring(0, 20)}...`);
  console.log('');
  
  const v2Endpoints = [
    {
      url: `${v2BaseUrl}/opportunities`,
      method: 'V2 Method 1: /opportunities (basic)'
    },
    {
      url: `${v2BaseUrl}/opportunities?locationId=${locationId}`,
      method: 'V2 Method 2: /opportunities?locationId={locationId}'
    },
    {
      url: `${v2BaseUrl}/opportunities?contactId=${contactId}`,
      method: 'V2 Method 3: /opportunities?contactId={contactId}'
    },
    {
      url: `${v2BaseUrl}/opportunities?locationId=${locationId}&contactId=${contactId}`,
      method: 'V2 Method 4: /opportunities?locationId={locationId}&contactId={contactId}'
    },
    {
      url: `${v2BaseUrl}/opportunities?locationId=${locationId}&limit=5`,
      method: 'V2 Method 5: /opportunities with limit'
    }
  ];
  
  for (const endpoint of v2Endpoints) {
    console.log(`🔍 Testing: ${endpoint.method}`);
    const result = await testEndpoint(endpoint.url, endpoint.method);
    
    if (result.success) {
      console.log(`✅ SUCCESS - Status: ${result.status}, Opportunities: ${result.opportunityCount}`);
      if (result.data) {
        console.log(`   Response keys: ${Object.keys(result.data).join(', ')}`);
        if (result.data.opportunities && result.data.opportunities.length > 0) {
          const sample = result.data.opportunities[0];
          console.log(`   Sample opportunity keys: ${Object.keys(sample).join(', ')}`);
        }
      }
    } else {
      console.log(`❌ FAILED - Status: ${result.status || 'N/A'}, Error: ${result.error}`);
    }
    console.log('');
  }
  
  // Also test the original v1 endpoint for comparison
  console.log('🔄 Comparing with V1 API...');
  const v1Result = await testEndpoint('https://services.leadconnectorhq.com/opportunities?locationId=' + locationId, 'V1 Comparison');
  if (v1Result.success) {
    console.log(`✅ V1 SUCCESS - Status: ${v1Result.status}`);
  } else {
    console.log(`❌ V1 FAILED - Status: ${v1Result.status || 'N/A'}, Error: ${v1Result.error}`);
  }
};

testV2Endpoints().catch(console.error);