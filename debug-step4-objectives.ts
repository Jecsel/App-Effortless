import { db } from './server/db';
import { sharedAnalysisWorkflowSubmissions } from './shared/schema';
import { eq } from 'drizzle-orm';

const shareToken = 'a9d4d18b932006d5bd0b33120c47cb2898804a7d26bfe9f345def3985e053176';

async function debugStep4() {
  try {
    console.log('🔍 Debugging Step 4 objectives for share token:', shareToken);
    
    // Get the submission data
    const submission = await db
      .select()
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken))
      .limit(1);
    
    if (submission.length === 0) {
      console.log('❌ No submission found for this token');
      return;
    }
    
    const data = submission[0];
    console.log('\n📊 Submission found:');
    console.log('- ID:', data.id);
    console.log('- Meeting ID:', data.meetingId);
    console.log('- Created:', data.createdAt);
    console.log('- Last Modified:', data.lastModifiedAt);
    
    console.log('\n📝 Core Objectives:', data.coreObjectives);
    console.log('\n📝 Key Tasks:', data.keyTasks);
    
    console.log('\n🤖 AI Confidence Scores:');
    const aiScores = data.aiConfidenceScores as any;
    if (aiScores) {
      console.log('- Has AI Scores:', true);
      console.log('- Enhanced Objectives:', aiScores.enhancedObjectives ? aiScores.enhancedObjectives.length : 0);
      console.log('- Raw Objectives:', aiScores.rawObjectives ? aiScores.rawObjectives.length : 0);
      
      if (aiScores.enhancedObjectives) {
        console.log('\n📊 Enhanced Objectives:');
        aiScores.enhancedObjectives.forEach((obj: any, i: number) => {
          console.log(`  ${i + 1}. ${typeof obj === 'string' ? obj : obj.objective || obj}`);
        });
      }
    } else {
      console.log('- No AI Scores stored');
    }
    
    console.log('\n✅ Step Completion Status:');
    console.log('- Step 1:', data.stepCompletionStatus?.step1 || false);
    console.log('- Step 2:', data.stepCompletionStatus?.step2 || false);
    console.log('- Step 3:', data.stepCompletionStatus?.step3 || false);
    console.log('- Step 4:', data.stepCompletionStatus?.step4 || false);
    
    // Check what the API would return for step 4
    console.log('\n🌐 What API would return for Step 4:');
    let objectives = data.coreObjectives || [];
    let tasks = data.keyTasks || [];
    
    if (aiScores?.enhancedObjectives && Array.isArray(aiScores.enhancedObjectives)) {
      objectives = aiScores.enhancedObjectives.map((obj: any) => 
        typeof obj === 'string' ? obj : obj.objective || obj
      );
      console.log('- Would use enhanced objectives:', objectives.length);
    } else {
      console.log('- Would use core objectives:', objectives ? objectives.length : 0);
    }
    
    console.log('\n📋 Final objectives that would be returned:', objectives);
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    process.exit(0);
  }
}

debugStep4();