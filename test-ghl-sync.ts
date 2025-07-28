import { db } from './server/db';
import { ghlContacts } from './shared/schema';
import { GHLService } from './server/services/ghlService';

async function testGHLSync() {
  console.log('🔍 Testing GHL Customer Sync');
  console.log('='.repeat(60));

  try {
    // 1. Check current GHL contacts in database
    console.log('\n📊 Current Database State:');
    const currentContacts = await db.select().from(ghlContacts);
    console.log(`Total contacts in database: ${currentContacts.length}`);
    
    if (currentContacts.length > 0) {
      console.log('\nSample contacts:');
      currentContacts.slice(0, 3).forEach(contact => {
        console.log(`  - ${contact.firstName} ${contact.lastName} (${contact.email || 'no email'})`);
      });
    }

    // 2. Test GHL connection
    console.log('\n🔗 Testing GHL Connection:');
    const ghlService = new GHLService();
    const connectionTest = await ghlService.testConnection();
    console.log(`Connection status: ${connectionTest.success ? '✅ SUCCESS' : '❌ FAILED'}`);
    console.log(`Message: ${connectionTest.message}`);
    
    if (!connectionTest.success) {
      console.log('\n❌ Cannot proceed without valid GHL connection');
      console.log('Please check your GHL_ACCESS_TOKEN or GHL_API_KEY environment variable');
      return;
    }

    // 3. Test syncing a small batch of contacts
    console.log('\n🔄 Testing Contact Sync (small batch):');
    const syncResult = await ghlService.syncContacts({
      maxContacts: 10, // Just sync 10 contacts for testing
      onProgress: (progress) => {
        console.log(`  Processing: ${progress.current}/${progress.total} - ${progress.currentContact}`);
      }
    });

    console.log('\n📈 Sync Results:');
    console.log(`Success: ${syncResult.success ? '✅' : '❌'}`);
    console.log(`New contacts synced: ${syncResult.contactsSynced}`);
    console.log(`Contacts updated: ${syncResult.contactsUpdated}`);
    console.log(`Total processed: ${syncResult.totalProcessed}`);
    console.log(`Message: ${syncResult.message}`);
    
    if (syncResult.errors.length > 0) {
      console.log('\n⚠️  Errors:');
      syncResult.errors.forEach(error => console.log(`  - ${error}`));
    }

    // 4. Verify synced data
    console.log('\n✅ Verifying Synced Data:');
    const newContactCount = await db.select().from(ghlContacts);
    console.log(`Total contacts after sync: ${newContactCount.length}`);
    
    // Show recently synced contacts
    const recentContacts = await db.select()
      .from(ghlContacts)
      .limit(5);
    
    if (recentContacts.length > 0) {
      console.log('\nRecently synced contacts:');
      recentContacts.forEach(contact => {
        console.log(`  - ${contact.firstName} ${contact.lastName}`);
        console.log(`    Email: ${contact.email || 'N/A'}`);
        console.log(`    Phone: ${contact.phone || 'N/A'}`);
        console.log(`    Company: ${contact.companyName || 'N/A'}`);
        console.log(`    Tags: ${contact.tags?.join(', ') || 'None'}`);
      });
    }

    // 5. Test incremental sync
    console.log('\n🔄 Testing Incremental Sync:');
    const incrementalResult = await ghlService.syncContacts({
      maxContacts: 5,
      since: new Date(Date.now() - 24 * 60 * 60 * 1000), // Last 24 hours
      onProgress: (progress) => {
        console.log(`  Processing: ${progress.current}/${progress.total} - ${progress.currentContact}`);
      }
    });
    
    console.log(`Incremental sync results: ${incrementalResult.contactsUpdated} updated, ${incrementalResult.contactsSynced} new`);

  } catch (error) {
    console.error('\n❌ Test failed:', error);
    console.error('Stack trace:', error instanceof Error ? error.stack : 'No stack trace');
  }

  process.exit(0);
}

// Run the test
testGHLSync();