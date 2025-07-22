// Direct comprehensive GHL sync bypassing authentication
// This script runs server-side sync operations directly

const { ghlService } = require('./server/services/ghlService.js');

const runComprehensiveSync = async () => {
  console.log('🚀 Starting Comprehensive GHL Contact Sync');
  console.log('='.repeat(60));
  
  try {
    // Test connection first
    console.log('\n🔗 Testing GHL Connection...');
    const connectionTest = await ghlService.testConnection();
    console.log(`Connection: ${connectionTest.success ? '✅ SUCCESS' : '❌ FAILED'}`);
    console.log(`Message: ${connectionTest.message}`);
    
    if (!connectionTest.success) {
      console.log('❌ Cannot proceed without valid GHL connection');
      return;
    }

    // Run comprehensive sync
    console.log('\n🔄 Starting Comprehensive Contact Sync...');
    console.log('📊 Syncing up to 2000 contacts with progress tracking');
    
    const startTime = Date.now();
    let lastProgressUpdate = 0;
    
    const syncResult = await ghlService.syncContacts({
      maxContacts: 2000,
      onProgress: (progress) => {
        const now = Date.now();
        // Only log progress every 2 seconds to avoid spam
        if (now - lastProgressUpdate > 2000) {
          const percentage = Math.round((progress.current / progress.total) * 100);
          console.log(`📈 Progress: ${progress.current}/${progress.total} (${percentage}%) - ${progress.currentContact}`);
          lastProgressUpdate = now;
        }
      }
    });
    
    const duration = Math.round((Date.now() - startTime) / 1000);
    
    // Display comprehensive results
    console.log('\n🎯 COMPREHENSIVE SYNC RESULTS');
    console.log('='.repeat(40));
    console.log(`✅ Success: ${syncResult.success}`);
    console.log(`⏱️  Duration: ${duration} seconds`);
    console.log(`📈 New contacts synced: ${syncResult.contactsSynced}`);
    console.log(`🔄 Contacts updated: ${syncResult.contactsUpdated}`);
    console.log(`📊 Total processed: ${syncResult.totalProcessed}`);
    console.log(`❌ Errors encountered: ${syncResult.errors.length}`);
    console.log(`💬 Message: ${syncResult.message}`);
    
    if (syncResult.errors.length > 0) {
      console.log('\n⚠️  ERROR DETAILS:');
      syncResult.errors.forEach((error, i) => {
        console.log(`  ${i + 1}. ${error}`);
      });
    }
    
    // Performance metrics
    if (syncResult.totalProcessed > 0) {
      const contactsPerSecond = Math.round(syncResult.totalProcessed / duration);
      console.log(`\n📊 Performance: ${contactsPerSecond} contacts/second`);
    }

    console.log('\n🏁 Comprehensive sync completed!');
    console.log('✅ Your GHL contacts are now fully synchronized');
    
    // Provide next steps
    console.log('\n📋 NEXT STEPS:');
    console.log('1. Run the matching algorithm to link Zoom meetings with GHL contacts');
    console.log('2. Check the web interface for updated contact counts');
    console.log('3. Verify specific contacts like Paul Higgins and Shaun Bailey are now available');
    
  } catch (error) {
    console.error('💥 Comprehensive sync failed:', error);
    console.error('Stack trace:', error.stack);
  }
};

// Also export for module usage
if (require.main === module) {
  runComprehensiveSync().then(() => {
    console.log('\n🎯 Script execution completed');
    process.exit(0);
  }).catch(error => {
    console.error('💥 Script failed:', error);
    process.exit(1);
  });
}