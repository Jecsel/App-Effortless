// Comprehensive matching for all TradieVA Strategy Session meetings
import { db } from '../db';
import { meetings, ghlContacts, meetingClientLinks } from '../../shared/schema';
import { eq, sql, and } from 'drizzle-orm';

// Enhanced name extraction for TradieVA meetings
function extractNamesFromTitle(title: string): string[] {
  const names: string[] = [];
  
  // Primary pattern: "TradieVA Strategy Session (...) - Name"
  const tradiePattern = /TradieVA\s+Strategy\s+Session[^-]*-\s*(.+?)(?:\s*\(|$)/i;
  const tradieMatch = tradiePattern.exec(title);
  if (tradieMatch) {
    const name = tradieMatch[1].trim();
    if (name.length > 2) {
      names.push(name);
    }
  }
  
  // Alternative pattern: "TradieVA Strategy Session with Name"
  const withPattern = /TradieVA\s+Strategy\s+Session\s+with\s+(.+)/i;
  const withMatch = withPattern.exec(title);
  if (withMatch && !tradieMatch) {
    const name = withMatch[1].trim();
    if (name.length > 2) {
      names.push(name);
    }
  }
  
  return names;
}

// Enhanced similarity calculation with compound name support
function calculateSimilarity(extractedName: string, contactName: string): number {
  const normalize = (str: string) => str.toLowerCase()
    .replace(/[^\w\s&]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  
  const norm1 = normalize(extractedName);
  const norm2 = normalize(contactName);
  
  // Exact match
  if (norm1 === norm2) {
    return 1.0;
  }
  
  // Containment match (handles compound names)
  if (norm1.includes(norm2) || norm2.includes(norm1)) {
    return 0.9;
  }
  
  // Word-level matching for complex names
  const words1 = norm1.split(' ').filter(w => w.length > 1);
  const words2 = norm2.split(' ').filter(w => w.length > 1);
  
  let matchingWords = 0;
  for (const word1 of words1) {
    for (const word2 of words2) {
      if (word1 === word2) {
        matchingWords++;
        break;
      }
    }
  }
  
  const wordMatchRatio = matchingWords / Math.max(words1.length, words2.length);
  return wordMatchRatio >= 0.7 ? wordMatchRatio * 0.8 : 0;
}

// Find best contact match for extracted name
function findBestContactMatch(extractedName: string, contacts: any[]): { contact: any; similarity: number } | null {
  let bestMatch = null;
  let bestScore = 0;
  
  for (const contact of contacts) {
    const fullName = `${contact.firstName || ''} ${contact.lastName || ''}`.trim();
    if (!fullName) continue;
    
    const similarity = calculateSimilarity(extractedName, fullName);
    if (similarity > bestScore && similarity >= 0.6) {
      bestScore = similarity;
      bestMatch = { contact, similarity };
    }
  }
  
  return bestMatch;
}

const runComprehensiveMatching = async () => {
  console.log('🎯 Starting Comprehensive TradieVA Meeting Matching');
  console.log('='.repeat(60));
  
  try {
    // Get all unmatched TradieVA meetings
    const unmatchedMeetings = await db.select({
      id: meetings.id,
      title: meetings.title,
      startTime: meetings.startTime
    })
    .from(meetings)
    .where(and(
      sql`${meetings.title} ILIKE '%TradieVA Strategy Session%'`,
      sql`${meetings.id} NOT IN (SELECT meeting_id FROM meeting_client_links)`
    ))
    .orderBy(meetings.startTime);
    
    console.log(`📋 Found ${unmatchedMeetings.length} unmatched TradieVA meetings`);
    
    if (unmatchedMeetings.length === 0) {
      console.log('✅ All TradieVA meetings are already matched!');
      return;
    }
    
    // Get all GHL contacts for matching
    const allContacts = await db.select().from(ghlContacts);
    console.log(`👥 Available contacts: ${allContacts.length}`);
    
    let matchesFound = 0;
    let matchesMade = 0;
    const results: any[] = [];
    
    console.log('\n🔍 Processing meetings for matches...\n');
    
    for (const meeting of unmatchedMeetings) {
      console.log(`📅 Meeting ${meeting.id}: "${meeting.title}"`);
      
      // Extract names from title
      const extractedNames = extractNamesFromTitle(meeting.title);
      
      if (extractedNames.length === 0) {
        console.log(`  ❌ No names extracted`);
        results.push({
          meetingId: meeting.id,
          title: meeting.title,
          status: 'no_names_extracted'
        });
        continue;
      }
      
      console.log(`  🎯 Extracted names: ${JSON.stringify(extractedNames)}`);
      
      let bestOverallMatch = null;
      let bestOverallScore = 0;
      
      // Try each extracted name
      for (const extractedName of extractedNames) {
        const match = findBestContactMatch(extractedName, allContacts);
        if (match && match.similarity > bestOverallScore) {
          bestOverallMatch = match;
          bestOverallScore = match.similarity;
        }
      }
      
      if (bestOverallMatch) {
        const contact = bestOverallMatch.contact;
        const confidence = Math.round(bestOverallMatch.similarity * 95);
        
        console.log(`  ✅ Match found: ${contact.firstName} ${contact.lastName} (${confidence}%)`);
        console.log(`  📧 Email: ${contact.email || 'no email'}`);
        
        try {
          // Insert the match
          await db.insert(meetingClientLinks).values({
            meetingId: meeting.id,
            ghlContactId: contact.id,
            relationshipType: 'participant',
            confidenceScore: confidence,
            matchMethod: 'title_direct',
            verifiedByUser: false
          });
          
          matchesMade++;
          console.log(`  💾 Match saved to database`);
          
          results.push({
            meetingId: meeting.id,
            title: meeting.title,
            contactName: `${contact.firstName} ${contact.lastName}`,
            contactEmail: contact.email,
            confidence: confidence,
            status: 'matched'
          });
          
        } catch (insertError: any) {
          console.log(`  ❌ Failed to save match: ${insertError.message}`);
          results.push({
            meetingId: meeting.id,
            title: meeting.title,
            status: 'save_failed',
            error: insertError.message
          });
        }
        
        matchesFound++;
      } else {
        console.log(`  ❌ No suitable match found (threshold: 60%)`);
        results.push({
          meetingId: meeting.id,
          title: meeting.title,
          status: 'no_match_found'
        });
      }
      
      console.log(''); // Blank line for readability
    }
    
    // Summary report
    console.log('🎯 COMPREHENSIVE MATCHING RESULTS');
    console.log('='.repeat(40));
    console.log(`📊 Meetings processed: ${unmatchedMeetings.length}`);
    console.log(`🎯 Matches found: ${matchesFound}`);
    console.log(`💾 Matches saved: ${matchesMade}`);
    console.log(`📈 Success rate: ${Math.round((matchesMade / unmatchedMeetings.length) * 100)}%`);
    
    // Breakdown by status
    const statusCounts: Record<string, number> = {};
    results.forEach(result => {
      statusCounts[result.status] = (statusCounts[result.status] || 0) + 1;
    });
    
    console.log('\n📊 Status Breakdown:');
    Object.entries(statusCounts).forEach(([status, count]) => {
      console.log(`  ${status}: ${count}`);
    });
    
    // Show successful matches
    const successfulMatches = results.filter(r => r.status === 'matched');
    if (successfulMatches.length > 0) {
      console.log('\n✅ Successfully Matched Meetings:');
      successfulMatches.forEach((match, i) => {
        console.log(`  ${i + 1}. ${match.contactName} (${match.confidence}%) - ${match.title.substring(0, 50)}...`);
      });
    }
    
    console.log('\n🏁 Comprehensive TradieVA matching completed!');
    
  } catch (error) {
    console.error('💥 Matching failed:', error);
    console.error('Stack trace:', (error as Error).stack);
  }
};

// Run the matching
runComprehensiveMatching().then(() => {
  console.log('\n🎯 Script execution completed');
  process.exit(0);
}).catch(error => {
  console.error('💥 Script failed:', error);
  process.exit(1);
});