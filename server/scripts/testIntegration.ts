#!/usr/bin/env tsx
import { db } from "../db";
import { meetings, ghlContacts } from "@shared/schema";
import { storage } from "../storage";
import { InsertMeeting } from "@shared/schema";
import { eq } from "drizzle-orm";

async function testIntegration() {
  try {
    console.log("Testing GHL Integration End-to-End...\n");
    
    // Test case: Create a new meeting and verify it gets auto-matched to GHL contact
    const testMeeting: InsertMeeting = {
      userId: 5, // Admin user
      title: "TradieVA Strategy Session - Joe Brady", 
      startTime: new Date(),
      duration: 60,
      status: "completed",
      participants: [
        { name: "Joe Brady", email: "joe@jmbwaterproofingsolutions.com.au" },
        { name: "Test User", email: "test@example.com" }
      ]
    };
    
    console.log("1. Creating test meeting:", testMeeting.title);
    const createdMeeting = await storage.createMeeting(testMeeting);
    console.log(`   Meeting created with ID: ${createdMeeting.id}`);
    
    // Wait a moment for async matching to complete
    console.log("2. Waiting for async matching to complete...");
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    // Check if the meeting was matched
    console.log("3. Checking if meeting was matched to GHL contact...");
    const updatedMeeting = await storage.getMeetingById(createdMeeting.id);
    
    if (updatedMeeting?.ghlContactId) {
      console.log(`   ✅ SUCCESS! Meeting matched to GHL contact ID: ${updatedMeeting.ghlContactId}`);
      
      // Get the contact details
      const [contact] = await db
        .select()
        .from(ghlContacts)
        .where(eq(ghlContacts.id, updatedMeeting.ghlContactId));
      
      if (contact) {
        console.log(`   Contact: ${contact.firstName} ${contact.lastName}`);
        console.log(`   Email: ${contact.email}`);
      }
    } else {
      console.log(`   ❌ FAILED: Meeting was not matched to any GHL contact`);
    }
    
    // Test case 2: Meeting with only name in title (no email)
    const testMeeting2: InsertMeeting = {
      userId: 5,
      title: "Meeting with James Buchanan",
      startTime: new Date(),
      duration: 30,
      status: "completed",
      participants: []
    };
    
    console.log("\n4. Creating second test meeting (name only):", testMeeting2.title);
    const createdMeeting2 = await storage.createMeeting(testMeeting2);
    console.log(`   Meeting created with ID: ${createdMeeting2.id}`);
    
    await new Promise(resolve => setTimeout(resolve, 2000));
    
    console.log("5. Checking second meeting match...");
    const updatedMeeting2 = await storage.getMeetingById(createdMeeting2.id);
    
    if (updatedMeeting2?.ghlContactId) {
      console.log(`   ✅ SUCCESS! Meeting matched to GHL contact ID: ${updatedMeeting2.ghlContactId}`);
    } else {
      console.log(`   ❌ No match found (this might be expected if no James Buchanan in contacts)`);
    }
    
    // Clean up test data
    console.log("\n6. Cleaning up test data...");
    await db.delete(meetings).where(eq(meetings.id, createdMeeting.id));
    await db.delete(meetings).where(eq(meetings.id, createdMeeting2.id));
    console.log("   Test meetings deleted");
    
    console.log("\n✅ Integration test complete!");
    process.exit(0);
  } catch (error) {
    console.error("Integration test failed:", error);
    process.exit(1);
  }
}

// Run the test
testIntegration();