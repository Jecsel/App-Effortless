// Test comprehensive GHL sync functionality

const testComprehensiveSync = async () => {
  console.log('🚀 Testing Comprehensive GHL Contact Sync');
  console.log('='.repeat(50));
  
  try {
    // Test 1: Check current contact count
    console.log('\n📊 Current Database State:');
    const beforeResponse = await fetch('http://localhost:5000/api/ghl/contacts', {
      headers: {
        'Cookie': 'connect.sid=s%3Aeffortless%40processpartner.org.Hw96LcAjdSrqvr0S6QF7BQI1DWaH3wjH'
      }
    });
    
    if (beforeResponse.ok) {
      const beforeContacts = await beforeResponse.json();
      console.log(`📋 Contacts in database: ${beforeContacts.length}`);
      
      // Show some example contacts
      const sampleContacts = beforeContacts.slice(0, 5);
      console.log('\n📝 Sample contacts:');
      sampleContacts.forEach(contact => {
        console.log(`  - ${contact.firstName || ''} ${contact.lastName || ''} (${contact.email || 'no email'})`);
      });
    }

    // Test 2: Test GHL connection
    console.log('\n🔗 Testing GHL Connection:');
    const connectionResponse = await fetch('http://localhost:5000/api/ghl/test-connection', {
      headers: {
        'Cookie': 'connect.sid=s%3Aeffortless%40processpartner.org.Hw96LcAjdSrqvr0S6QF7BQI1DWaH3wjH'
      }
    });
    
    if (connectionResponse.ok) {
      const connectionResult = await connectionResponse.json();
      console.log(`✅ Connection: ${connectionResult.success ? 'SUCCESS' : 'FAILED'}`);
      console.log(`📍 Location ID: ${connectionResult.locationId}`);
      console.log(`💬 Message: ${connectionResult.message}`);
    } else {
      console.log('❌ Connection test failed');
      return;
    }

    // Test 3: Run enhanced sync with progress tracking
    console.log('\n🔄 Starting Enhanced Sync with Progress Tracking:');
    console.log('⏱️  This may take a few minutes for comprehensive sync...');
    
    const syncResponse = await fetch('http://localhost:5000/api/ghl/sync-contacts-simple', {
      method: 'POST',
      headers: {
        'Cookie': 'connect.sid=s%3Aeffortless%40processpartner.org.Hw96LcAjdSrqvr0S6QF7BQI1DWaH3wjH',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ maxContacts: 500 }) // Start with 500 for testing
    });
    
    if (syncResponse.ok) {
      const syncResult = await syncResponse.json();
      console.log('\n🎯 Sync Results:');
      console.log(`✅ Success: ${syncResult.success}`);
      console.log(`📈 New contacts synced: ${syncResult.contactsSynced}`);
      console.log(`🔄 Contacts updated: ${syncResult.contactsUpdated}`);
      console.log(`📊 Total processed: ${syncResult.totalProcessed}`);
      console.log(`❌ Errors: ${syncResult.errors?.length || 0}`);
      console.log(`💬 Message: ${syncResult.message}`);
      
      if (syncResult.errors && syncResult.errors.length > 0) {
        console.log('\n⚠️  Errors encountered:');
        syncResult.errors.forEach((error, i) => {
          console.log(`  ${i + 1}. ${error}`);
        });
      }
    } else {
      console.log('❌ Sync failed');
      const errorText = await syncResponse.text();
      console.log(`Error: ${errorText}`);
      return;
    }

    // Test 4: Check database state after sync
    console.log('\n📊 Database State After Sync:');
    const afterResponse = await fetch('http://localhost:5000/api/ghl/contacts', {
      headers: {
        'Cookie': 'connect.sid=s%3Aeffortless%40processpartner.org.Hw96LcAjdSrqvr0S6QF7BQI1DWaH3wjH'
      }
    });
    
    if (afterResponse.ok) {
      const afterContacts = await afterResponse.json();
      console.log(`📋 Total contacts now: ${afterContacts.length}`);
      
      // Look for specific contacts we care about
      const targetContacts = ['Paul Higgins', 'Shaun Bailey', 'Kirby Walker', 'Brad Walker'];
      console.log('\n🎯 Checking for specific contacts:');
      
      for (const targetName of targetContacts) {
        const [firstName, lastName] = targetName.split(' ');
        const found = afterContacts.find(contact => 
          contact.firstName?.toLowerCase() === firstName.toLowerCase() && 
          contact.lastName?.toLowerCase() === lastName.toLowerCase()
        );
        
        if (found) {
          console.log(`✅ Found: ${found.firstName} ${found.lastName} (${found.email})`);
        } else {
          console.log(`❌ Missing: ${targetName}`);
        }
      }
      
      // Show newest contacts
      const newestContacts = afterContacts
        .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))
        .slice(0, 10);
      
      console.log('\n🆕 Most recently updated contacts:');
      newestContacts.forEach((contact, i) => {
        console.log(`  ${i + 1}. ${contact.firstName || ''} ${contact.lastName || ''} (${contact.email || 'no email'})`);
      });
    }

    console.log('\n🏁 Comprehensive sync test completed!');
    
  } catch (error) {
    console.error('💥 Test failed:', error);
  }
};

// Run the test
testComprehensiveSync();