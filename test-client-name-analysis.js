// Test script for client name in analysis generation
const { GeneralAnalysisService } = require('./server/services/generalAnalysisService');
const { storage } = require('./server/storage');

async function testClientNameAnalysis() {
  try {
    console.log('\n=== Testing Client Name in Analysis ===\n');
    
    // Test with meeting 3205 which has "alex miller" as the contact
    const meetingId = 3205;
    
    console.log(`Testing with meeting ID: ${meetingId}`);
    
    // Get the meeting details
    const meeting = await storage.getMeetingById(meetingId);
    if (!meeting) {
      console.error('Meeting not found');
      process.exit(1);
    }
    
    console.log('Meeting found:', meeting.title);
    
    // Get the linked GHL contact
    if (meeting.ghlContactId) {
      const contact = await storage.getGhlContactById(meeting.ghlContactId);
      if (contact) {
        console.log('GHL Contact found:');
        console.log(`  Name: ${contact.firstName} ${contact.lastName}`);
        console.log(`  Email: ${contact.email}`);
      }
    }
    
    // Force regenerate the analysis
    console.log('\nRegenerating analysis with client name...\n');
    const analysis = await GeneralAnalysisService.generateGeneralAnalysis(meetingId);
    
    console.log('\n=== Analysis Generated Successfully ===');
    console.log(`Analysis ID: ${analysis.id}`);
    console.log(`Share Token: ${analysis.shareToken}`);
    
    // Parse and check the general analysis
    if (analysis.generalAnalysis) {
      console.log('\n=== Checking General Analysis for Client Name ===');
      const generalAnalysis = analysis.generalAnalysis;
      
      // Check if "Alex" appears in the analysis
      const alexCount = (generalAnalysis.match(/Alex/gi) || []).length;
      const speakerCount = (generalAnalysis.match(/the speaker/gi) || []).length;
      const participantCount = (generalAnalysis.match(/the participant/gi) || []).length;
      const subjectCount = (generalAnalysis.match(/the subject/gi) || []).length;
      
      console.log(`\nName usage statistics:`);
      console.log(`  "Alex" appears: ${alexCount} times`);
      console.log(`  "the speaker" appears: ${speakerCount} times`);
      console.log(`  "the participant" appears: ${participantCount} times`);
      console.log(`  "the subject" appears: ${subjectCount} times`);
      
      // Show a sample of the analysis
      console.log('\n=== Sample of General Analysis (first 500 chars) ===');
      console.log(generalAnalysis.substring(0, 500) + '...');
    }
    
    // Check personal details fields
    if (analysis.personalDetails) {
      console.log('\n=== Checking Personal Details Fields ===');
      const fields = ['passions', 'personality', 'techComfort', 'freeTime', 'currentReading'];
      
      for (const field of fields) {
        if (analysis.personalDetails[field]) {
          const value = String(analysis.personalDetails[field]);
          console.log(`\n${field}:`);
          console.log(`  Sample: ${value.substring(0, 200)}...`);
          
          // Check for name usage
          const hasAlex = value.toLowerCase().includes('alex');
          const hasSpeaker = value.toLowerCase().includes('the speaker');
          console.log(`  Uses "Alex": ${hasAlex ? '✅' : '❌'}`);
          console.log(`  Uses "the speaker": ${hasSpeaker ? '❌ (should not)' : '✅ (good)'}`);
        }
      }
    }
    
    console.log('\n=== Test Complete ===\n');
    process.exit(0);
    
  } catch (error) {
    console.error('Test failed:', error);
    process.exit(1);
  }
}

// Run the test
testClientNameAnalysis();