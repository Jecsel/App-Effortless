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

async function debugZoomParticipants() {
  const accountId = process.env.ZOOM_ACCOUNT_ID;
  const clientId = process.env.ZOOM_CLIENT_ID;
  const clientSecret = process.env.ZOOM_CLIENT_SECRET;
  
  console.log('🔍 Debugging Zoom Participants API...');
  
  try {
    // Get access token
    const tokenResponse = await makeRequest('https://zoom.us/oauth/token', {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      },
      body: `grant_type=account_credentials&account_id=${accountId}`
    });
    
    const tokenData = JSON.parse(tokenResponse.data);
    const accessToken = tokenData.access_token;
    console.log('✅ Access token obtained');
    
    // Get recent meetings with different parameters
    console.log('\n🔍 Getting recent meetings...');
    const meetingsResponse = await makeRequest('https://api.zoom.us/v2/users/me/meetings?type=previous_meetings&page_size=10', {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${accessToken}` }
    });
    
    if (!meetingsResponse.ok) {
      console.log('❌ Failed to get meetings:', meetingsResponse.data);
      return;
    }
    
    const meetingsData = JSON.parse(meetingsResponse.data);
    console.log(`📊 Found ${meetingsData.meetings?.length || 0} meetings`);
    
    if (meetingsData.meetings && meetingsData.meetings.length > 0) {
      console.log('\n🔍 Testing participants endpoint for multiple meetings...');
      
      for (let i = 0; i < Math.min(5, meetingsData.meetings.length); i++) {
        const meeting = meetingsData.meetings[i];
        console.log(`\n📅 Meeting ${i + 1}: ${meeting.topic}`);
        console.log(`   UUID: ${meeting.uuid}`);
        console.log(`   ID: ${meeting.id}`);
        console.log(`   Start: ${meeting.start_time}`);
        
        // Test participants endpoint
        const participantsResponse = await makeRequest(`https://api.zoom.us/v2/report/meetings/${encodeURIComponent(meeting.uuid)}/participants`, {
          method: 'GET',
          headers: { 'Authorization': `Bearer ${accessToken}` }
        });
        
        if (participantsResponse.ok) {
          const participantsData = JSON.parse(participantsResponse.data);
          console.log(`   ✅ Participants: ${participantsData.participants?.length || 0} found`);
        } else {
          console.log(`   ❌ Participants failed: ${participantsResponse.status} ${participantsResponse.statusText}`);
          console.log(`   Error: ${participantsResponse.data}`);
          
          // Check for specific error codes
          try {
            const errorData = JSON.parse(participantsResponse.data);
            if (errorData.code === 4711) {
              console.log('   🎯 SCOPE ERROR: Missing report:read:list_meeting_participants:admin');
            } else if (errorData.code === 3001) {
              console.log('   📝 MEETING NOT FOUND: UUID may be invalid or meeting too old');
            }
          } catch (e) {
            // Error parsing JSON
          }
        }
      }
    }
    
    // Also test the report endpoint with a different approach
    console.log('\n🔍 Testing report users endpoint...');
    const reportResponse = await makeRequest('https://api.zoom.us/v2/report/users', {
      method: 'GET',
      headers: { 'Authorization': `Bearer ${accessToken}` }
    });
    
    if (reportResponse.ok) {
      console.log('✅ Report users endpoint: Working');
    } else {
      console.log('❌ Report users endpoint: Failed');
      console.log(`   Error: ${reportResponse.data}`);
    }
    
  } catch (error) {
    console.log('❌ Debug error:', error.message);
  }
}

console.log('🚀 Starting Zoom Participants Debug...');
debugZoomParticipants();