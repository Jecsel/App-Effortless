// Comprehensive auto-matching scan for all meetings
const baseUrl = 'http://localhost:5000';

async function scanAllMeetings() {
  try {
    console.log('🔍 Starting comprehensive auto-matching scan...\n');
    
    // Get all meetings
    const meetingsResponse = await fetch(`${baseUrl}/api/meetings`);
    const meetings = await meetingsResponse.json();
    
    console.log(`📊 Found ${meetings.length} total meetings to analyze\n`);
    
    const highConfidenceMatches = [];
    const allResults = [];
    
    // Process meetings in batches to avoid overwhelming the server
    const batchSize = 5;
    for (let i = 0; i < meetings.length; i += batchSize) {
      const batch = meetings.slice(i, i + batchSize);
      
      console.log(`Processing batch ${Math.floor(i/batchSize) + 1}/${Math.ceil(meetings.length/batchSize)} (meetings ${i+1}-${Math.min(i+batchSize, meetings.length)})`);
      
      const batchPromises = batch.map(async (meeting) => {
        try {
          const response = await fetch(`${baseUrl}/api/shared-workflow/debug/ghl-prefill-test/${meeting.id}`);
          const result = await response.json();
          
          if (result.success && result.contactData && result.contactData.source === 'ghl_auto_match') {
            const confidence = result.contactData.confidence || 0;
            const matchData = {
              meetingId: meeting.id,
              meetingTitle: result.debug.meetingTitle,
              extractedNames: result.debug.extractedNames,
              contactData: result.contactData,
              confidence: confidence,
              matchingContactsCount: result.debug.matchingContactsCount
            };
            
            allResults.push(matchData);
            
            if (confidence >= 0.90) {
              highConfidenceMatches.push(matchData);
              console.log(`✅ HIGH CONFIDENCE MATCH: "${meeting.title}" → ${result.contactData.fullName} (${Math.round(confidence * 100)}%)`);
            } else if (confidence >= 0.75) {
              console.log(`⚠️  Medium confidence: "${meeting.title}" → ${result.contactData.fullName} (${Math.round(confidence * 100)}%)`);
            }
          } else {
            console.log(`❌ No match: "${meeting.title}"`);
          }
        } catch (error) {
          console.log(`🚫 Error processing meeting ${meeting.id}: ${error.message}`);
        }
      });
      
      await Promise.all(batchPromises);
      
      // Small delay between batches
      if (i + batchSize < meetings.length) {
        await new Promise(resolve => setTimeout(resolve, 100));
      }
    }
    
    console.log('\n' + '='.repeat(80));
    console.log('📈 COMPREHENSIVE AUTO-MATCHING SCAN RESULTS');
    console.log('='.repeat(80));
    
    console.log(`\n📊 SUMMARY STATISTICS:`);
    console.log(`   Total Meetings Scanned: ${meetings.length}`);
    console.log(`   Total Matches Found: ${allResults.length}`);
    console.log(`   High Confidence Matches (≥90%): ${highConfidenceMatches.length}`);
    console.log(`   Medium Confidence Matches (75-89%): ${allResults.filter(r => r.confidence >= 0.75 && r.confidence < 0.90).length}`);
    console.log(`   Low Confidence Matches (<75%): ${allResults.filter(r => r.confidence < 0.75).length}`);
    
    if (highConfidenceMatches.length > 0) {
      console.log(`\n🎯 HIGH CONFIDENCE MATCHES (≥90%):`);
      console.log('-'.repeat(80));
      
      highConfidenceMatches
        .sort((a, b) => b.confidence - a.confidence)
        .forEach((match, index) => {
          console.log(`\n${index + 1}. Meeting ID: ${match.meetingId}`);
          console.log(`   Title: "${match.meetingTitle}"`);
          console.log(`   Extracted Names: ${match.extractedNames.join(', ')}`);
          console.log(`   Matched Contact: ${match.contactData.fullName}`);
          console.log(`   Email: ${match.contactData.email || 'N/A'}`);
          console.log(`   Phone: ${match.contactData.mobile || 'N/A'}`);
          console.log(`   Company: ${match.contactData.companyName || 'N/A'}`);
          console.log(`   Confidence: ${Math.round(match.confidence * 100)}%`);
          console.log(`   Total Candidates: ${match.matchingContactsCount}`);
        });
    }
    
    // Show some medium confidence matches for context
    const mediumMatches = allResults.filter(r => r.confidence >= 0.75 && r.confidence < 0.90);
    if (mediumMatches.length > 0) {
      console.log(`\n📋 MEDIUM CONFIDENCE MATCHES (75-89%) - Top 5:`);
      console.log('-'.repeat(80));
      
      mediumMatches
        .sort((a, b) => b.confidence - a.confidence)
        .slice(0, 5)
        .forEach((match, index) => {
          console.log(`\n${index + 1}. "${match.meetingTitle}" → ${match.contactData.fullName} (${Math.round(match.confidence * 100)}%)`);
        });
    }
    
    console.log('\n' + '='.repeat(80));
    console.log('✅ Scan completed successfully!');
    
    return {
      totalMeetings: meetings.length,
      highConfidenceMatches,
      allMatches: allResults
    };
    
  } catch (error) {
    console.error('❌ Scan failed:', error.message);
    throw error;
  }
}

// Run the scan
scanAllMeetings()
  .then(results => {
    console.log(`\n🎉 Found ${results.highConfidenceMatches.length} high-confidence auto-matches ready for production use!`);
  })
  .catch(error => {
    console.error('💥 Fatal error:', error);
    process.exit(1);
  });