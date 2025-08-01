// Test script to verify the enhanced AI goals analysis for meeting 1651
import { OperationalInsightsAnalysisService } from './server/services/operationalInsightsAnalysisService.js';

async function testGoalsAnalysis() {
  console.log('🔍 Testing enhanced AI goals analysis for meeting 1651...\n');
  
  try {
    const meetingId = 1651;
    const result = await OperationalInsightsAnalysisService.analyzeOperationalInsights(meetingId);
    
    if (result) {
      console.log('✅ AI Analysis Results:');
      console.log('─'.repeat(50));
      
      // Display confidence
      console.log(`🎯 Confidence Score: ${(result.confidence * 100).toFixed(1)}%`);
      console.log('');
      
      // Display goals analysis
      if (result.goals12Months) {
        console.log('📈 12-Month Goals Analysis:');
        
        if (result.goals12Months.transcriptGoals && result.goals12Months.transcriptGoals.length > 0) {
          console.log('\n🎯 PRIMARY: Transcript-Based Goals:');
          result.goals12Months.transcriptGoals.forEach((goal, index) => {
            console.log(`  ${index + 1}. ${goal}`);
          });
        }
        
        if (result.goals12Months.industryBenchmarkGoals && result.goals12Months.industryBenchmarkGoals.length > 0) {
          console.log('\n🏭 SECONDARY: Industry-Specific Goals:');
          result.goals12Months.industryBenchmarkGoals.forEach((goal, index) => {
            console.log(`  ${index + 1}. ${goal}`);
          });
        }
        
        if (result.goals12Months.suggestedGoals && result.goals12Months.suggestedGoals.length > 0) {
          console.log('\n💡 ENHANCED: AI-Generated Suggestions:');
          result.goals12Months.suggestedGoals.forEach((suggestion, index) => {
            console.log(`  ${index + 1}. ${suggestion.goal} (${suggestion.category}, ${suggestion.priority})`);
          });
        }
      }
      
      // Display challenges
      if (result.currentChallenges && result.currentChallenges.length > 0) {
        console.log('\n🚧 Current Challenges Identified:');
        result.currentChallenges.forEach((challenge, index) => {
          console.log(`  ${index + 1}. ${challenge}`);
        });
      }
      
      console.log('\n' + '─'.repeat(50));
      console.log('✅ Test completed successfully!\n');
      
      // Show prioritization logic
      const hasTranscriptGoals = result.goals12Months?.transcriptGoals?.length > 0;
      const hasIndustryGoals = result.goals12Months?.industryBenchmarkGoals?.length > 0;
      
      console.log('🧠 AI Prioritization Logic:');
      console.log(`  • Transcript Goals Found: ${hasTranscriptGoals ? 'YES' : 'NO'} ${hasTranscriptGoals ? '(HIGH PRIORITY)' : ''}`);
      console.log(`  • Industry Goals Available: ${hasIndustryGoals ? 'YES' : 'NO'} ${hasIndustryGoals ? '(SECONDARY)' : ''}`);
      console.log(`  • Source Priority: ${hasTranscriptGoals ? 'TRANSCRIPT-BASED' : hasIndustryGoals ? 'INDUSTRY-SPECIFIC' : 'FALLBACK'}`);
      
    } else {
      console.log('❌ No analysis results returned');
    }
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    console.error('Stack trace:', error.stack);
  }
}

testGoalsAnalysis();