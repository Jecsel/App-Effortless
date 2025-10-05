#!/usr/bin/env tsx
import { GHLMatchingService } from "../services/ghlMatchingService";

async function testGhlMatching() {
  try {
    console.log("Testing GHL Matching Service...\n");
    
    const service = new GHLMatchingService();
    
    // Test cases for name extraction
    const testTitles = [
      "TradieVA Strategy Session - Joe Brady",
      "James Buchanan interview",
      "Rob Rule 2-Week Debrief (Tradie VA)",
      "Victor / Kit",
      "Google Calendar Meeting (not synced)",
      "Webinar with James Buchanan: CRM Best Practices",
      "BuildersVA Strategy Session (APB) - Alex Miller",
      "Anne Hadgraft Talent Kick Off (Tradie VA)",
    ];
    
    console.log("=== NAME EXTRACTION TESTS ===");
    for (const title of testTitles) {
      const extracted = service.extractNamesFromTitle(title);
      console.log(`"${title}"`);
      console.log(`  → Extracted: ${JSON.stringify(extracted)}`);
      console.log();
    }
    
    // Test a real meeting match
    console.log("=== MATCHING TEST ===");
    const testMeetingId = 3178; // "TradieVA - Preparing for Talent / Offload Roadmap Review - Joe Brady"
    
    const result = await service.matchMeetingToContact(testMeetingId);
    console.log(`Meeting ${testMeetingId} matching result:`);
    console.log(`  GHL Contact ID: ${result.ghlContactId}`);
    console.log(`  Confidence: ${result.confidence}%`);
    console.log(`  Match Method: ${result.matchMethod}`);
    if (result.debugInfo) {
      console.log(`  Debug Info:`, result.debugInfo);
    }
    
    console.log("\n✅ Test complete!");
  } catch (error) {
    console.error("Test failed:", error);
    process.exit(1);
  }
  
  process.exit(0);
}

// Run the test
testGhlMatching();