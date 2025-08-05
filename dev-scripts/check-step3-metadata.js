const { db } = require('./dist/server/db');
const { sharedAnalysisWorkflowSubmissions } = require('./dist/shared/schema');
const { eq } = require('drizzle-orm');

async function checkMetadata() {
  try {
    const token = process.env.CHECK_SHARE_TOKEN || '9682edcf53d09877467b89a3fd52bc5537422e79b5a1b6e92b1f274a80d3831c';
    
    const submission = await db
      .select()
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, token))
      .limit(1);
    
    if (submission.length > 0) {
      const aiScores = submission[0].aiConfidenceScores;
      console.log('\n=== AI Confidence Scores for Step 3 ===');
      console.log('Full aiConfidenceScores:', JSON.stringify(aiScores, null, 2));
      
      if (aiScores) {
        console.log('\nStep 3 specific metadata:');
        console.log('- autoAnalyzedStep3:', aiScores.autoAnalyzedStep3);
        console.log('- confidenceStep3:', aiScores.confidenceStep3);
        console.log('- currentChallengesAnalysis:', aiScores.currentChallengesAnalysis);
        console.log('- goals12MonthsAnalysis:', aiScores.goals12MonthsAnalysis);
      } else {
        console.log('\nNo AI metadata found - AI analysis has not been run for Step 3 yet');
      }
    }
  } catch (error) {
    console.error('Error:', error);
  } finally {
    process.exit(0);
  }
}

checkMetadata();
