// Check current API token scopes and permissions
import https from 'https';

const checkCurrentScopes = async () => {
  const accessToken = process.env.GHL_ACCESS_TOKEN;
  const locationId = process.env.GHL_LOCATION_ID;
  
  if (!accessToken || !locationId) {
    console.log('❌ Missing GHL_ACCESS_TOKEN or GHL_LOCATION_ID');
    return;
  }
  
  console.log(`🔍 Checking Current API Token Permissions`);
  console.log(`🔑 Token: ${accessToken.substring(0, 30)}...`);
  console.log(`📍 Location: ${locationId}`);
  console.log('');
  
  // Check what endpoints are available with current token
  const baseUrl = 'https://services.leadconnectorhq.com';
  const headers = {
    'Authorization': `Bearer ${accessToken}`,
    'Version': '2021-07-28',
    'Content-Type': 'application/json'
  };
  
  const testEndpoint = async (url, name) => {
    return new Promise((resolve) => {
      const req = https.request(url, { headers, method: 'GET' }, (res) => {
        let data = '';
        res.on('data', (chunk) => data += chunk);
        res.on('end', () => {
          resolve({
            name,
            status: res.statusCode,
            success: res.statusCode === 200,
            error: res.statusCode !== 200 ? data.substring(0, 100) : null
          });
        });
      });
      
      req.on('error', (error) => {
        resolve({ name, success: false, error: error.message });
      });
      
      req.setTimeout(5000, () => {
        req.destroy();
        resolve({ name, success: false, error: 'Timeout' });
      });
      
      req.end();
    });
  };
  
  // Test various API endpoints to determine current scope
  const scopeTests = [
    { url: `${baseUrl}/contacts?locationId=${locationId}&limit=1`, name: 'Contacts (Read)' },
    { url: `${baseUrl}/calendars?locationId=${locationId}`, name: 'Calendars (Read)' },
    { url: `${baseUrl}/opportunities?locationId=${locationId}`, name: 'Opportunities (Read)' },
    { url: `${baseUrl}/pipelines?locationId=${locationId}`, name: 'Pipelines (Read)' },
    { url: `${baseUrl}/users?locationId=${locationId}`, name: 'Users (Read)' },
    { url: `${baseUrl}/locations/${locationId}`, name: 'Location Settings (Read)' },
    { url: `${baseUrl}/workflows?locationId=${locationId}`, name: 'Workflows (Read)' },
    { url: `${baseUrl}/campaigns?locationId=${locationId}`, name: 'Campaigns (Read)' },
    { url: `${baseUrl}/forms?locationId=${locationId}`, name: 'Forms (Read)' },
    { url: `${baseUrl}/custom-fields?locationId=${locationId}`, name: 'Custom Fields (Read)' },
    { url: `${baseUrl}/funnels?locationId=${locationId}`, name: 'Funnels (Read)' }
  ];
  
  console.log('📊 Testing API Endpoint Access:');
  console.log('');
  
  const results = [];
  for (const test of scopeTests) {
    const result = await testEndpoint(test.url, test.name);
    results.push(result);
    
    if (result.success) {
      console.log(`✅ ${result.name} - ACCESSIBLE`);
    } else {
      const errorType = result.status === 401 ? 'UNAUTHORIZED' : 
                       result.status === 403 ? 'FORBIDDEN' : 
                       result.status === 404 ? 'NOT_FOUND' : 'ERROR';
      console.log(`❌ ${result.name} - ${errorType} (${result.status})`);
    }
  }
  
  console.log('');
  console.log('📈 Access Summary:');
  const accessible = results.filter(r => r.success);
  const unauthorized = results.filter(r => r.status === 401);
  const forbidden = results.filter(r => r.status === 403);
  const notFound = results.filter(r => r.status === 404);
  
  console.log(`   ✅ Accessible: ${accessible.length}/${results.length} endpoints`);
  console.log(`   🚫 Unauthorized (401): ${unauthorized.length} endpoints`);
  console.log(`   ⛔ Forbidden (403): ${forbidden.length} endpoints`);
  console.log(`   ❓ Not Found (404): ${notFound.length} endpoints`);
  
  if (accessible.length > 0) {
    console.log('');
    console.log('✅ Current API Scopes Include:');
    accessible.forEach(result => console.log(`   • ${result.name}`));
  }
  
  if (unauthorized.length > 0 || forbidden.length > 0) {
    console.log('');
    console.log('🔒 Missing API Scopes (Need Higher Access):');
    [...unauthorized, ...forbidden].forEach(result => console.log(`   • ${result.name}`));
  }
};

checkCurrentScopes().catch(console.error);