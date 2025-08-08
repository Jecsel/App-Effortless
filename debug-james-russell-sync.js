import { zoomService } from './server/services/zoomService.js';
import { storage } from './server/storage.js';

async function debugJamesRussellSync() {
  try {
    console.log('🔍 Starting James Russell sync debug...');
    
    // Get Zoom credentials
    const credentials = await storage.getZoomCredentials(1); // Assuming user ID 1
    if (!credentials) {
      console.error('❌ No Zoom credentials found');
      return;
    }

    // Get fresh access token
    let accessToken = credentials.accessToken;
    if (!accessToken || !credentials.tokenExpiry || credentials.tokenExpiry < new Date()) {
      console.log('🔄 Getting fresh access token...');
      accessToken = await zoomService.getAccessToken(
        credentials.accountId,
        credentials.clientId,
        credentials.clientSecret
      );
    }

    // Get meetings specifically for James Russell from the last 30 days
    const fromDate = new Date();
    fromDate.setDate(fromDate.getDate() - 30);
    
    console.log(`📅 Fetching James Russell meetings from ${fromDate.toISOString()}`);
    
    try {
      const jamesMeetings = await zoomService.getMeetingsForUser(
        accessToken, 
        'james@buildersva.com', 
        fromDate
      );
      
      console.log(`📊 Found ${jamesMeetings.length} meetings for James Russell`);
      
      if (jamesMeetings.length > 0) {
        console.log('\n📋 James Russell meetings:');
        jamesMeetings.forEach((meeting, index) => {
          console.log(`  ${index + 1}. ${meeting.topic}`);
          console.log(`     ID: ${meeting.id}`);
          console.log(`     Date: ${meeting.start_time}`);
          console.log(`     Duration: ${meeting.duration} min`);
          console.log(`     Type: ${meeting.type}`);
          console.log('');
        });
        
        // Check if Anthony Khoury meeting is in the list
        const anthonyMeeting = jamesMeetings.find(m => 
          m.topic.toLowerCase().includes('anthony') || 
          m.topic.toLowerCase().includes('khoury') ||
          m.topic.toLowerCase().includes('tradieva kick-off')
        );
        
        if (anthonyMeeting) {
          console.log('✅ FOUND Anthony Khoury meeting in API:');
          console.log(`   Topic: ${anthonyMeeting.topic}`);
          console.log(`   ID: ${anthonyMeeting.id}`);
          console.log(`   Date: ${anthonyMeeting.start_time}`);
          console.log(`   Status: ${anthonyMeeting.status || 'N/A'}`);
        } else {
          console.log('❌ Anthony Khoury meeting NOT found in James Russell\'s meetings');
        }
        
      } else {
        console.log('❌ No meetings found for James Russell in the last 30 days');
      }
      
    } catch (apiError) {
      console.error('❌ Error fetching James Russell meetings from API:', apiError.message);
      
      if (apiError.message.includes('404')) {
        console.log('💡 This might indicate James Russell doesn\'t have meetings or permission issues');
      } else if (apiError.message.includes('401')) {
        console.log('💡 This indicates authentication issues with James Russell\'s account');
      } else if (apiError.message.includes('403')) {
        console.log('💡 This indicates permission issues - our app might not have access to James Russell\'s meetings');
      }
    }
    
    // Also check what users we can see in the account
    console.log('\n👥 Checking all Zoom users in account...');
    try {
      const allUsers = await zoomService.getUsers(accessToken);
      const jamesUser = allUsers.find(u => u.email === 'james@buildersva.com');
      
      if (jamesUser) {
        console.log('✅ James Russell found in user list:');
        console.log(`   ID: ${jamesUser.id}`);
        console.log(`   Email: ${jamesUser.email}`);
        console.log(`   Status: ${jamesUser.status}`);
        console.log(`   Type: ${jamesUser.type}`);
        console.log(`   PMI: ${jamesUser.pmi}`);
      } else {
        console.log('❌ James Russell NOT found in user list');
      }
    } catch (error) {
      console.error('❌ Error fetching user list:', error.message);
    }

  } catch (error) {
    console.error('❌ Debug failed:', error);
  }
}

debugJamesRussellSync().catch(console.error);