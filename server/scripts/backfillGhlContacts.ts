#!/usr/bin/env tsx
import { db } from "../db";
import { meetings, ghlContacts } from "@shared/schema";
import { eq, isNull } from "drizzle-orm";
import { GHLMatchingService } from "../services/ghlMatchingService";

async function backfillGhlContacts() {
  try {
    console.log("Starting GHL contact backfill for meetings...");
    
    // Initialize the matching service
    const matchingService = new GHLMatchingService();
    
    // Get all meetings that don't have a GHL contact ID
    const unmatchedMeetings = await db
      .select()
      .from(meetings)
      .where(isNull(meetings.ghlContactId))
      .orderBy(meetings.id);
    
    console.log(`Found ${unmatchedMeetings.length} meetings without GHL contact IDs`);
    
    // Get all GHL contacts for matching
    const allContacts = await db.select().from(ghlContacts);
    console.log(`Found ${allContacts.length} GHL contacts for matching`);
    
    let matchedCount = 0;
    let failedCount = 0;
    const unmatched: any[] = [];
    
    // Process in batches to avoid timeout
    const BATCH_SIZE = 50;
    const totalBatches = Math.ceil(unmatchedMeetings.length / BATCH_SIZE);
    
    for (let batchNum = 0; batchNum < totalBatches; batchNum++) {
      const startIdx = batchNum * BATCH_SIZE;
      const endIdx = Math.min((batchNum + 1) * BATCH_SIZE, unmatchedMeetings.length);
      const batch = unmatchedMeetings.slice(startIdx, endIdx);
      
      console.log(`\nProcessing batch ${batchNum + 1}/${totalBatches} (meetings ${startIdx + 1}-${endIdx} of ${unmatchedMeetings.length})`);
      
      for (const meeting of batch) {
        try {
          // Extract name from meeting title
          const extractedName = matchingService.extractNamesFromTitle(meeting.title);
          
          if (!extractedName.firstName && !extractedName.lastName) {
            // Skip logging for each individual no-name extraction to reduce output
            unmatched.push({ id: meeting.id, title: meeting.title, reason: "No name extracted" });
            failedCount++;
            continue;
          }
          
          // Find matching contact
          const matchedContact = await matchingService.findMatchingContact(
            extractedName,
            meeting.participants || [],
            allContacts
          );
          
          if (matchedContact) {
            // Update the meeting with the matched contact ID
            await db
              .update(meetings)
              .set({ ghlContactId: matchedContact.id })
              .where(eq(meetings.id, meeting.id));
            
            matchedCount++;
            // Log only every 10th match to reduce output
            if (matchedCount % 10 === 0) {
              console.log(`✅ Progress: ${matchedCount} matched so far...`);
            }
          } else {
            unmatched.push({ 
              id: meeting.id, 
              title: meeting.title, 
              extractedName,
              participants: meeting.participants,
              reason: "No matching contact found" 
            });
            failedCount++;
          }
        } catch (error) {
          console.error(`Error processing meeting ${meeting.id}:`, error);
          unmatched.push({ 
            id: meeting.id, 
            title: meeting.title, 
            reason: `Error: ${error instanceof Error ? error.message : 'Unknown error'}` 
          });
          failedCount++;
        }
      }
      
      // Log progress after each batch
      console.log(`Batch ${batchNum + 1} complete. Total matched: ${matchedCount}, Total failed: ${failedCount}`);
    }
    
    // Summary
    console.log("\n=== BACKFILL SUMMARY ===");
    console.log(`Total meetings processed: ${unmatchedMeetings.length}`);
    console.log(`Successfully matched: ${matchedCount} (${(matchedCount / unmatchedMeetings.length * 100).toFixed(2)}%)`);
    console.log(`Failed to match: ${failedCount}`);
    
    if (unmatched.length > 0) {
      console.log("\n=== UNMATCHED MEETINGS ===");
      unmatched.forEach(m => {
        console.log(`- Meeting ${m.id}: "${m.title}"`);
        if (m.extractedName) {
          console.log(`  Extracted: ${JSON.stringify(m.extractedName)}`);
        }
        console.log(`  Reason: ${m.reason}`);
      });
    }
    
    console.log("\n✅ Backfill complete!");
    process.exit(0);
  } catch (error) {
    console.error("Fatal error during backfill:", error);
    process.exit(1);
  }
}

// Run the backfill
backfillGhlContacts();