// Test script to check GHL opportunities endpoints
import https from 'https';

const testEndpoints = async () => {
  const contactId = 'ki0Vg71G5ZrL3ySyVfyq'; // Alex Cachia
  const accessToken = process.env.GHL_ACCESS_TOKEN;
  const locationId = process.env.GHL_LOCATION_ID;
  
  if (!accessToken || !locationId) {
    console.log('❌ Missing GHL_ACCESS_TOKEN or GHL_LOCATION_ID');
    return;
  }
  
  const baseUrl = 'https://services.leadconnectorhq.com';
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
              opportunityCount: result.opportunities?.length || 0
            });
          } catch (e) {
            resolve({
              method,
              status: res.statusCode,
              success: false,
              error: `Parse error: ${data.substring(0, 100)}`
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
      
      req.setTimeout(5000, () => {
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
  
  console.log(`🧪 Testing GHL Opportunities Endpoints for contact: ${contactId}`);
  console.log(`📍 Location ID: ${locationId}`);
  console.log(`🔑 Access Token: ${accessToken.substring(0, 20)}...`);
  console.log('');
  
  const endpoints = [
    {
      url: `${baseUrl}/opportunities?contactId=${contactId}&locationId=${locationId}`,
      method: 'Method 1: /opportunities?contactId={contactId}'
    },
    {
      url: `${baseUrl}/contacts/${contactId}/opportunities?locationId=${locationId}`,
      method: 'Method 2: /contacts/{contactId}/opportunities'
    },
    {
      url: `${baseUrl}/opportunities?locationId=${locationId}&contactId=${contactId}`,
      method: 'Method 3: /opportunities?locationId={locationId}&contactId={contactId}'
    },
    {
      url: `${baseUrl}/opportunities?locationId=${locationId}&limit=5`,
      method: 'Method 4: /opportunities (basic)'
    }
  ];
  
  for (const endpoint of endpoints) {
    console.log(`🔍 Testing: ${endpoint.method}`);
    const result = await testEndpoint(endpoint.url, endpoint.method);
    
    if (result.success) {
      console.log(`✅ SUCCESS - Status: ${result.status}, Opportunities: ${result.opportunityCount}`);
      if (result.data && result.data.opportunities) {
        console.log(`   Sample data keys: ${Object.keys(result.data).join(', ')}`);
      }
    } else {
      console.log(`❌ FAILED - Status: ${result.status || 'N/A'}, Error: ${result.error}`);
    }
    console.log('');
  }
};

testEndpoints().catch(console.error);