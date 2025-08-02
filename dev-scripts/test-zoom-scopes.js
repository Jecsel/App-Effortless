import https from 'https';

async function makeRequest(url, options) {
  return new Promise((resolve, reject) => {
    const req = https.request(url, options, (res) => {
      let data = '';
      res.on('data', (chunk) => data += chunk);
      res.on('end', () => {
        resolve({
          status: res.statusCode,
          statusText: res.statusMessage,
          data: data,
          ok: res.statusCode >= 200 && res.statusCode < 300
        });
      });
    });
    req.on('error', reject);
    if (options.body) req.write(options.body);
    req.end();
  });
}

async function testZoomScopes() {
  const accountId = process.env.ZOOM_ACCOUNT_ID;
  const clientId = process.env.ZOOM_CLIENT_ID;
  const clientSecret = process.env.ZOOM_CLIENT_SECRET;
  
  console.log('🔍 Testing Zoom API Scopes...');
  
  if (!accountId || !clientId || !clientSecret) {
    console.log('❌ Missing Zoom credentials');
    console.log(`   ZOOM_ACCOUNT_ID: ${accountId ? 'Set' : 'Missing'}`);
    console.log(`   ZOOM_CLIENT_ID: ${clientId ? 'Set' : 'Missing'}`);
    console.log(`   ZOOM_CLIENT_SECRET: ${clientSecret ? 'Set' : 'Missing'}`);
    return;
  }
  
  try {
    // Get access token
    console.log('🔑 Getting access token...');
    const tokenResponse = await makeRequest('https://zoom.us/oauth/token', {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: `grant_type=account_credentials&account_id=${accountId}`
    });
    
    if (!tokenResponse.ok) {
      console.log('❌ Failed to get access token:', tokenResponse.data);
      return;
    }
    
    const tokenData = JSON.parse(tokenResponse.data);
    const accessToken = tokenData.access_token;
    console.log('✅ Access token obtained');
    console.log(`📋 Token scopes: ${tokenData.scope || 'Not specified'}`);
    
    // Test user info endpoint (should work)
    console.log('\n🔍 Testing basic user scope...');
    const userResponse = await makeRequest('https://api.zoom.us/v2/users/me', {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${accessToken}` }
    });
    
    if (userResponse.ok) {
      console.log('✅ Basic user scope: Working');
    } else {
      console.log('❌ Basic user scope: Failed');
      console.log(`   Status: ${userResponse.status} ${userResponse.statusText}`);
    }
    
    // Test meetings endpoint (should work)
    console.log('\n🔍 Testing meetings scope...');
    const meetingsResponse = await makeRequest('https://api.zoom.us/v2/users/me/meetings?type=previous_meetings&page_size=5', {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${accessToken}` }
    });
    
    if (meetingsResponse.ok) {
      console.log('✅ Meetings scope: Working');
      const meetingsData = JSON.parse(meetingsResponse.data);
      
      if (meetingsData.meetings && meetingsData.meetings.length > 0) {
        const testMeeting = meetingsData.meetings[0];
        console.log(`\n🔍 Testing participants scope with meeting: ${testMeeting.uuid}`);
        
        // Test participants endpoint (this should fail with scope error)
        const participantsResponse = await makeRequest(`https://api.zoom.us/v2/report/meetings/${encodeURIComponent(testMeeting.uuid)}/participants`, {
          method: 'GET',
          headers: { 'Authorization': `Bearer ${accessToken}` }
        });
        
        if (participantsResponse.ok) {
          console.log('✅ Participants scope: Working');
          const participantsData = JSON.parse(participantsResponse.data);
          console.log(`   Found ${participantsData.participants?.length || 0} participants`);
        } else {
          console.log('❌ Participants scope: FAILED');
          console.log(`   Status: ${participantsResponse.status} ${participantsResponse.statusText}`);
          console.log(`   Error: ${participantsResponse.data}`);
          
          // Check if it's the specific scope error
          try {
            const errorData = JSON.parse(participantsResponse.data);
            if (errorData.code === 4711) {
              console.log('🎯 CONFIRMED: Missing "report:read:list_meeting_participants:admin" scope');
            }
          } catch (e) {
            // Error parsing JSON, continue
          }
        }
      } else {
        console.log('ℹ️  No meetings found to test participants endpoint');
      }
    } else {
      console.log('❌ Meetings scope: Failed');
      console.log(`   Status: ${meetingsResponse.status} ${meetingsResponse.statusText}`);
    }
    
  } catch (error) {
    console.log('❌ Test error:', error.message);
  }
}

console.log('🚀 Starting Zoom API Scope Test...');
testZoomScopes();