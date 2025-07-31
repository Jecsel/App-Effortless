#!/usr/bin/env node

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
    // Test 1: Contact Pre-filling
    console.log('\n📋 Step 1: Testing Contact Pre-filling...');
    const contactResult = await makeRequest('GET', '/api/contact-prefill/meeting/2334');
    console.log('Status:', contactResult.status);
    if (contactResult.status === 200) {
      console.log('✅ Contact pre-filling successful');
      console.log('Fields populated:', Object.keys(contactResult.data).length);
      if (contactResult.data.websiteUrl) console.log('  - Website URL:', contactResult.data.websiteUrl);
      if (contactResult.data.industryType) console.log('  - Industry Type:', contactResult.data.industryType);
      if (contactResult.data.businessDescription) console.log('  - Business Description:', contactResult.data.businessDescription?.substring(0, 100) + '...');
    } else {
      console.log('❌ Contact pre-filling failed:', contactResult.data);
    }

    // Test 2: Business Fields Analysis
    console.log('\n🏗️ Step 2: Testing Business Fields Analysis...');
    const businessResult = await makeRequest('POST', '/api/business-analysis/meeting/2334');
    console.log('Status:', businessResult.status);
    if (businessResult.status === 200) {
      console.log('✅ Business analysis successful');
      console.log('Analysis data:', JSON.stringify(businessResult.data, null, 2).substring(0, 500) + '...');
    } else {
      console.log('❌ Business analysis failed:', businessResult.data);
    }

    // Test 3: AI Workflow Analysis
    console.log('\n🧠 Step 3: Testing AI Workflow Analysis...');
    const workflowResult = await makeRequest('POST', '/api/ai-workflow-analyze/meeting/2334');
    console.log('Status:', workflowResult.status);
    if (workflowResult.status === 200) {
      console.log('✅ AI workflow analysis successful');
      if (workflowResult.data.passionsAnalysis) {
        console.log('  - Passions Analysis confidence:', workflowResult.data.passionsAnalysis.confidence);
      }
      if (workflowResult.data.personalityAnalysis) {
        console.log('  - Personality Analysis confidence:', workflowResult.data.personalityAnalysis.confidence);
      }
    } else {
      console.log('❌ AI workflow analysis failed:', workflowResult.data);
    }

    console.log('\n🎯 Analysis Complete!');
    console.log('='.repeat(70));

  } catch (error) {
    console.error('❌ Test failed with error:', error.message);
  }
}

testJoeLabelleAnalysis();