const http = require('http');

const sessionCookie = 'zoom-analytics-dev=s%3AEEhMwcMkc-iAi-L8r8KIS0Px6ws66I10.KeDbRWjVHWPF%2BHpgq3n4kXhZpUQ%2BlQFGy1m2bQs9b%2Fw';

function makeRequest(method, path, data = null) {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'localhost',
      port: 5000,
      path: path,
      method: method,
      headers: {
        'Content-Type': 'application/json',
        'Cookie': sessionCookie
      }
    };

    const req = http.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => {
        try {
          const jsonData = JSON.parse(body);
          resolve({ status: res.statusCode, data: jsonData });
        } catch (e) {
          resolve({ status: res.statusCode, data: body });
        }
      });
    });

    req.on('error', (err) => {
      reject(err);
    });

    if (data) {
      req.write(JSON.stringify(data));
    }
    req.end();
  });
}

async function testJoeLabelleAnalysis() {
  console.log('🔍 Testing AI Auto-Population with Joe LaBelle Meeting (ID: 2334)');
  console.log('='.repeat(70));

  try {
    // Test Contact Pre-filling
    console.log('\n📋 Testing Contact Pre-filling...');
    const contactResult = await makeRequest('GET', '/api/contact-prefill/meeting/2334');
    console.log('Status:', contactResult.status);
    if (contactResult.status === 200) {
      console.log('✅ Contact pre-filling successful');
      console.log('Data:', JSON.stringify(contactResult.data, null, 2));
    } else {
      console.log('❌ Contact pre-filling failed:', contactResult.data);
    }

    // Test AI Workflow Analysis
    console.log('\n🧠 Testing AI Workflow Analysis...');
    const workflowResult = await makeRequest('POST', '/api/ai-workflow-analyze/meeting/2334');
    console.log('Status:', workflowResult.status);
    if (workflowResult.status === 200) {
      console.log('✅ AI workflow analysis successful');
      console.log('Data:', JSON.stringify(workflowResult.data, null, 2));
    } else {
      console.log('❌ AI workflow analysis failed:', workflowResult.data);
    }

  } catch (error) {
    console.error('❌ Test failed with error:', error.message);
  }
}

testJoeLabelleAnalysis();