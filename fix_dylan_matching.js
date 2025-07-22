// Fix Dylan Dempsey matching by syncing his contact and creating correct links
import { db } from './server/db.js';
import { ghlContacts, meetings, meetingClientLinks } from './shared/schema.js';
import { eq, and, sql } from 'drizzle-orm';

const fixDylanMatching = async () => {
  console.log('🔧 Fixing Dylan Dempsey meeting matches...');
  
  try {
    // First, let's sync Dylan Dempsey contact if not exists
    const dylanContact = {
      ghlContactId: 'TEMP_DYLAN_' + Date.now(),
      firstName: 'Dylan',
      lastName: 'Dempsey', 
      email: 'dylan@decoconstructions.com.au',
      companyName: 'Deco Constructions',
      phone: '+61438814768'
    };
    
    // Check if Dylan already exists
    let existingDylan = await db.select()
      .from(ghlContacts)
      .where(eq(ghlContacts.email, 'dylan@decoconstructions.com.au'))
      .limit(1);
    
    let dylanContactId;
    
    if (existingDylan.length === 0) {
      console.log('📝 Creating Dylan Dempsey contact...');
      const [newContact] = await db.insert(ghlContacts)
        .values(dylanContact)
        .returning({ id: ghlContacts.id });
      dylanContactId = newContact.id;
      console.log(`✅ Created Dylan Dempsey contact with ID: ${dylanContactId}`);
    } else {
      dylanContactId = existingDylan[0].id;
      console.log(`✅ Dylan Dempsey contact already exists with ID: ${dylanContactId}`);
    }
    
    // Find Dylan Dempsey meetings
    const dylanMeetings = await db.select({
      id: meetings.id,
      title: meetings.title
    })
    .from(meetings)
    .where(sql`${meetings.title} ILIKE '%Dylan Dempsey%'`);
    
    console.log(`📅 Found ${dylanMeetings.length} Dylan Dempsey meetings`);
    
    // Remove any existing incorrect links for these meetings
    for (const meeting of dylanMeetings) {
      await db.delete(meetingClientLinks)
        .where(eq(meetingClientLinks.meetingId, meeting.id));
      
      console.log(`🗑️ Removed existing links for meeting: ${meeting.title}`);
    }
    
    // Create correct links
    for (const meeting of dylanMeetings) {
      await db.insert(meetingClientLinks).values({
        meetingId: meeting.id,
        ghlContactId: dylanContactId,
        relationshipType: 'participant',
        confidenceScore: 95,
        matchMethod: 'title_direct',
        verifiedByUser: false
      });
      
      console.log(`✅ Created correct link for: ${meeting.title}`);
    }
    
    console.log('🎯 Dylan Dempsey matching fix completed successfully!');
    
  } catch (error) {
    console.error('❌ Error fixing Dylan matching:', error);
    throw error;
  }
};

fixDylanMatching().then(() => {
  console.log('✅ Script completed');
  process.exit(0);
}).catch(error => {
  console.error('💥 Script failed:', error);
  process.exit(1);
});