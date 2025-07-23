// Test indirect ways to get opportunity information from GHL
import https from 'https';

const testIndirectOpportunities = async () => {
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
  
  const testEndpoint = async (url, method, expectField = null) => {
    return new Promise((resolve) => {
      const req = https.request(url, { headers, method: 'GET' }, (res) => {
        let data = '';
        res.on('data', (chunk) => data += chunk);
        res.on('end', () => {
          try {
            const result = JSON.parse(data);
            const hasExpectedField = expectField ? (result[expectField] !== undefined) : true;
            resolve({
              method,
              status: res.statusCode,
              success: res.statusCode === 200,
              data: result,
              hasExpectedField,
              dataKeys: Object.keys(result || {}),
              recordCount: Array.isArray(result.data) ? result.data.length : (Array.isArray(result.contacts) ? result.contacts.length : 0)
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
  
  console.log(`🔍 Testing Indirect Opportunity Data Sources`);
  console.log(`📍 Location ID: ${locationId}`);
  console.log(`👤 Test Contact ID: ${contactId}`);
  console.log('');
  
  const indirectSources = [
    // 1. Contact with all custom fields (might contain opportunity references)
    {
      url: `${baseUrl}/contacts/${contactId}?locationId=${locationId}`,
      method: 'Contact Details (with custom fields)'
    },
    
    // 2. Contact notes/activities (might reference opportunities)
    {
      url: `${baseUrl}/contacts/${contactId}/notes?locationId=${locationId}`,
      method: 'Contact Notes'
    },
    
    // 3. Contact tasks (might be opportunity-related)
    {
      url: `${baseUrl}/contacts/${contactId}/tasks?locationId=${locationId}`,
      method: 'Contact Tasks'
    },
    
    // 4. Contact appointments (might have opportunity context)
    {
      url: `${baseUrl}/contacts/${contactId}/appointments?locationId=${locationId}`,
      method: 'Contact Appointments'
    },
    
    // 5. Pipelines (might show available opportunity stages)
    {
      url: `${baseUrl}/pipelines?locationId=${locationId}`,
      method: 'Pipelines (opportunity stages)'
    },
    
    // 6. Contact workflows (might indicate opportunity progression)
    {
      url: `${baseUrl}/contacts/${contactId}/workflow?locationId=${locationId}`,
      method: 'Contact Workflows'
    },
    
    // 7. Contact timeline/activities
    {
      url: `${baseUrl}/contacts/${contactId}/activities?locationId=${locationId}`,
      method: 'Contact Activities'
    },
    
    // 8. All contacts with filters (might show opportunity-related fields)
    {
      url: `${baseUrl}/contacts?locationId=${locationId}&limit=1`,
      method: 'All Contacts Sample (check for opportunity fields)'
    },
    
    // 9. Location settings (might show available opportunity features)
    {
      url: `${baseUrl}/locations/${locationId}`,
      method: 'Location Settings'
    },
    
    // 10. Tags (might include opportunity-related tags)
    {
      url: `${baseUrl}/contacts/${contactId}/tags?locationId=${locationId}`,
      method: 'Contact Tags'
    }
  ];
  
  for (const source of indirectSources) {
    console.log(`🔍 Testing: ${source.method}`);
    const result = await testEndpoint(source.url, source.method);
    
    if (result.success) {
      console.log(`✅ SUCCESS - Status: ${result.status}, Records: ${result.recordCount}`);
      console.log(`   Available keys: ${result.dataKeys.join(', ')}`);
      
      // Look for opportunity-related fields
      const opportunityFields = result.dataKeys.filter(key => 
        key.toLowerCase().includes('opportunity') || 
        key.toLowerCase().includes('pipeline') ||
        key.toLowerCase().includes('stage') ||
        key.toLowerCase().includes('deal')
      );
      
      if (opportunityFields.length > 0) {
        console.log(`🎯 OPPORTUNITY FIELDS FOUND: ${opportunityFields.join(', ')}`);
      }
      
      // Check if data contains opportunity references
      if (result.data && typeof result.data === 'object') {
        const dataStr = JSON.stringify(result.data).toLowerCase();
        if (dataStr.includes('opportunity') || dataStr.includes('pipeline') || dataStr.includes('deal')) {
          console.log(`🎯 OPPORTUNITY CONTENT DETECTED in response`);
        }
      }
    } else {
      console.log(`❌ FAILED - Status: ${result.status || 'N/A'}, Error: ${result.error}`);
    }
    console.log('');
  }
};

testIndirectOpportunities().catch(console.error);