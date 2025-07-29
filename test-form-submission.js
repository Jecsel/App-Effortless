// Test script to verify form submission functionality
const testFormSubmission = async () => {
  try {
    console.log('🧪 Testing form submission flow...');
    
    // Test form data
    const testData = {
      meetingId: 261,
      ghlContactId: 'test-contact-id',
      fullName: 'Test User',
      email: 'test@example.com',
      mobile: '+1234567890',
      website: 'https://test.com',
      industry: 'Construction',
      businessBrief: 'Test business brief',
      clientTypes: 'Test clients',
      businessChallenges: 'Test challenges',
      teamDetails: 'Test team',
      appliedSuggestions: ['businessBrief', 'clientTypes'],
      extractionSummary: {
        totalFields: 15,
        autoFilled: 8,
        suggested: 4,
        manual: 3,
        confidenceScore: 85
      }
    };

    const response = await fetch('http://localhost:5000/api/contact-forms/submit', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(testData),
    });

    const result = await response.json();
    console.log('📝 Form submission result:', result);

    if (result.success) {
      console.log('✅ Form submission successful!');
      console.log('📄 Submission ID:', result.data.id);
      
      // Test retrieval
      const getResponse = await fetch(`http://localhost:5000/api/contact-forms/meeting/${testData.meetingId}`);
      const getResult = await getResponse.json();
      console.log('📋 Retrieved submissions:', getResult);
    } else {
      console.log('❌ Form submission failed:', result.message);
    }

  } catch (error) {
    console.error('🚨 Test error:', error);
  }
};

testFormSubmission();