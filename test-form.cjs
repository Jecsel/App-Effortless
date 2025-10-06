const http = require('http');

// Helper to make requests
function makeRequest(options, postData = null) {
  return new Promise((resolve, reject) => {
    const req = http.request(options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve({ 
        statusCode: res.statusCode,
        headers: res.headers,
        data: data 
      }));
    });
    req.on('error', reject);
    if (postData) req.write(postData);
    req.end();
  });
}

async function testForm() {
  try {
    // 1. Login
    console.log('1. Logging in...');
    const loginData = JSON.stringify({ 
      username: 'test@example.com', 
      password: 'Test123!' 
    });
    
    const loginRes = await makeRequest({
      hostname: 'localhost',
      port: 5000,
      path: '/api/auth/login',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': loginData.length
      }
    }, loginData);
    
    console.log('Login response status:', loginRes.statusCode);
    
    const cookie = loginRes.headers['set-cookie'] ? 
      loginRes.headers['set-cookie'][0].split(';')[0] : null;
    
    if (!cookie) {
      console.log('Failed to get auth cookie');
      console.log('Response body:', loginRes.data);
      return;
    }
    console.log('✓ Login successful');
    
    // 2. Get submission data
    console.log('\n2. Fetching submission 712...');
    const submissionRes = await makeRequest({
      hostname: 'localhost',
      port: 5000,
      path: '/api/general-analysis/submission/712',
      method: 'GET',
      headers: { 'Cookie': cookie }
    });
    
    const submission = JSON.parse(submissionRes.data);
    console.log('✓ Submission loaded');
    console.log('  - Steps:', submission.steps?.length || 0);
    
    if (submission.steps?.[0]) {
      const fields = Object.keys(submission.steps[0].fields);
      console.log('  - Step 1 fields:', fields.slice(0, 5));
      
      // Check which format is used
      const hasSnakeCase = fields.some(f => f.includes('_'));
      const hasCamelCase = fields.some(f => /[a-z][A-Z]/.test(f));
      console.log('  - Field format: ' + 
        (hasSnakeCase ? 'snake_case' : '') + 
        (hasCamelCase ? 'camelCase' : '') +
        (!hasSnakeCase && !hasCamelCase ? 'unknown' : ''));
    }
    
    // 3. Get field definitions
    console.log('\n3. Fetching field definitions...');
    const defRes = await makeRequest({
      hostname: 'localhost',
      port: 5000,
      path: '/api/general-analysis/field-definitions',
      method: 'GET',
      headers: { 'Cookie': cookie }
    });
    
    const definitions = JSON.parse(defRes.data);
    console.log('✓ Field definitions loaded');
    console.log('  - Total fields:', definitions.fields?.length || 0);
    
    if (definitions.fields?.[0]) {
      console.log('  - First field:', {
        fieldName: definitions.fields[0].fieldName,
        step: definitions.fields[0].step,
        label: definitions.fields[0].label
      });
    }
    
    // 4. Test saving a field
    console.log('\n4. Testing field save...');
    const saveData = JSON.stringify({
      step: 1,
      fieldName: 'fullName',  // Using camelCase
      value: 'Test User Name'
    });
    
    const saveRes = await makeRequest({
      hostname: 'localhost',
      port: 5000,
      path: '/api/general-analysis/submission/712/field',
      method: 'PATCH',
      headers: {
        'Cookie': cookie,
        'Content-Type': 'application/json',
        'Content-Length': saveData.length
      }
    }, saveData);
    
    const saveResult = JSON.parse(saveRes.data);
    if (saveRes.statusCode === 200) {
      console.log('✓ Field save successful');
    } else {
      console.log('✗ Field save failed:', saveResult);
    }
    
    console.log('\n✅ All tests completed');
    
  } catch (error) {
    console.error('Test error:', error.message);
  }
}

testForm();