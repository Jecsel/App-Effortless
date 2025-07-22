// Simple GHL sync script
const { execSync } = require('child_process');

async function syncGHLContacts() {
  try {
    console.log('🔄 Starting GHL contacts sync...');
    
    // Use curl to get first 50 contacts and insert them via SQL
    const curlCommand = `curl -s -H "Authorization: Bearer ${process.env.GHL_ACCESS_TOKEN}" -H "Version: 2021-07-28" "https://services.leadconnectorhq.com/contacts/?locationId=${process.env.GHL_LOCATION_ID}&limit=50"`;
    
    const response = execSync(curlCommand, { encoding: 'utf8' });
    const data = JSON.parse(response);
    
    if (!data.contacts) {
      console.log('❌ No contacts returned from GHL API');
      return;
    }
    
    console.log(`📋 Processing ${data.contacts.length} contacts...`);
    
    // Insert contacts one by one via SQL
    let synced = 0;
    for (const contact of data.contacts) {
      try {
        const tags = Array.isArray(contact.tags) ? JSON.stringify(contact.tags) : '[]';
        
        const insertSQL = `
          INSERT INTO ghl_contacts 
            (ghl_contact_id, email, phone, first_name, last_name, company_name, source, tags, location_id)
          VALUES 
            ('${contact.id}', 
             ${contact.email ? `'${contact.email.replace(/'/g, "''")}'` : 'NULL'}, 
             ${contact.phone ? `'${contact.phone}'` : 'NULL'}, 
             ${contact.firstName ? `'${contact.firstName.replace(/'/g, "''")}'` : 'NULL'}, 
             ${contact.lastName ? `'${contact.lastName.replace(/'/g, "''")}'` : 'NULL'}, 
             ${contact.companyName ? `'${contact.companyName.replace(/'/g, "''")}'` : 'NULL'}, 
             ${contact.source ? `'${contact.source.replace(/'/g, "''")}'` : 'NULL'}, 
             '${tags}', 
             '${process.env.GHL_LOCATION_ID}')
          ON CONFLICT (ghl_contact_id) DO UPDATE SET
            email = excluded.email,
            phone = excluded.phone,
            first_name = excluded.first_name,
            last_name = excluded.last_name,
            company_name = excluded.company_name,
            source = excluded.source,
            tags = excluded.tags;
        `;
        
        execSync(`psql "${process.env.DATABASE_URL}" -c "${insertSQL}"`, { stdio: 'pipe' });
        synced++;
        
        // Check if this is Rob Rule or Process Perfect
        if (contact.firstName?.toLowerCase().includes('rob') || 
            contact.lastName?.toLowerCase().includes('rule') || 
            contact.email?.toLowerCase().includes('processp')) {
          console.log(`🎯 Found potential match: ${contact.firstName} ${contact.lastName} - ${contact.email}`);
        }
        
      } catch (insertError) {
        console.log(`⚠️  Error inserting contact ${contact.id}: ${insertError.message}`);
      }
    }
    
    console.log(`✅ Successfully synced ${synced} GHL contacts`);
    
    // Now search for Rob Rule specifically
    console.log('\n🔍 Searching for Rob Rule...');
    const searchResult = execSync(`psql "${process.env.DATABASE_URL}" -c "SELECT ghl_contact_id, first_name, last_name, email, company_name FROM ghl_contacts WHERE (first_name ILIKE '%rob%' OR last_name ILIKE '%rule%' OR email ILIKE '%processp%' OR company_name ILIKE '%process%perfect%') LIMIT 5;" --csv`, { encoding: 'utf8' });
    console.log('🎯 Rob Rule search results:');
    console.log(searchResult);
    
    return synced;
    
  } catch (error) {
    console.error('❌ Sync failed:', error.message);
    return 0;
  }
}

syncGHLContacts().then(result => {
  console.log(`\n📊 Final result: ${result} contacts synced`);
  process.exit(0);
});