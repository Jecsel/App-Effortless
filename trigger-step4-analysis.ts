import { db } from './server/db';
import { sharedAnalysisWorkflowSubmissions, meetings, transcripts, analysisShareLinks, salesAnalyses } from './shared/schema';
import { eq } from 'drizzle-orm';
import { AIWorkflowAnalyzer } from './server/services/aiWorkflowAnalyzer';

const shareToken = 'a9d4d18b932006d5bd0b33120c47cb2898804a7d26bfe9f345def3985e053176';

async function triggerStep4Analysis() {
  try {
    console.log('🔍 Triggering Step 4 analysis for share token:', shareToken);
    
    // Get the submission data
    const submission = await db
      .select()
      .from(sharedAnalysisWorkflowSubmissions)
      .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken))
      .limit(1);
    
    if (submission.length === 0) {
      console.log('❌ No submission found');
      return;
    }
    
    const data = submission[0];
    const meetingId = data.meetingId;
    
    console.log('\n📊 Current submission data:');
    console.log('- Meeting ID:', meetingId);
    console.log('- Has Step 1 data:', !!data.fullName);
    console.log('- Has Step 2 data:', !!data.industryType);
    console.log('- Has Step 3 data:', !!data.currentChallenges);
    
    // Get the meeting and transcript
    const meeting = await db
      .select()
      .from(meetings)
      .where(eq(meetings.id, meetingId))
      .limit(1);
    
    if (meeting.length === 0) {
      console.log('❌ No meeting found');
      return;
    }
    
    const transcript = await db
      .select()
      .from(transcripts)
      .where(eq(transcripts.meetingId, meetingId))
      .limit(1);
    
    if (transcript.length === 0) {
      console.log('❌ No transcript found');
      return;
    }
    
    console.log('\n📝 Meeting data:');
    console.log('- Meeting topic:', meeting[0].topic);
    console.log('- Has transcript:', !!transcript[0].rawText);
    console.log('- Transcript length:', transcript[0].rawText?.length || 0);
    
    // Get sales analysis data if available
    let salesAnalysisData;
    try {
      const salesAnalysisRecords = await db
        .select()
        .from(salesAnalyses)
        .where(eq(salesAnalyses.meetingId, meetingId))
        .limit(1);
      
      if (salesAnalysisRecords.length > 0) {
        const record = salesAnalysisRecords[0];
        salesAnalysisData = {
          currentChallenges: record.currentChallenges?.challenges || [],
          companyValues: record.companyValues?.values || [],
          roleSpecifications: record.roleSpecifications || {},
          jobDescription: record.jobDescription || {},
          talentProfile: record.talentProfile || {}
        };
        console.log('\n💼 Sales analysis data found');
      }
    } catch (error) {
      console.warn('Could not fetch sales analysis data:', error);
    }
    
    // Prepare context for AI analysis
    const context = {
      meetingId: meetingId,
      meetingTranscript: transcript[0].rawText || '',
      participantEmails: data.email ? [data.email] : [],
      meetingDuration: meeting[0].duration || 60,
      confidenceThreshold: 0.7
    };
    
    // Prepare all previous data
    const allPreviousData = {
      personalProfile: {
        fullName: data.fullName || undefined,
        passions: data.passions || undefined,
        personality: data.personality || undefined,
        techComfortLevel: data.techComfortLevel as any || undefined,
      },
      businessCore: {
        industryType: data.industryType || undefined,
        businessDescription: data.businessDescription || undefined,
        businessRunningLength: data.businessRunningLength || undefined,
        primaryClientTypes: data.primaryClientTypes || undefined,
        coreCompanyValues: data.coreCompanyValues || undefined,
        currentSoftwareTools: data.currentSoftwareTools || undefined,
      },
      operationalInsights: {
        currentChallenges: data.currentChallenges as any || undefined,
        goals12Months: data.goals12Months || undefined,
        timeAllocation: data.timeAllocationData || undefined,
        teamStructure: data.teamStructureData || undefined,
        busyImpact: data.busyImpactData as any || undefined,
      },
      salesAnalysis: salesAnalysisData
    };
    
    console.log('\n🤖 Running AI analysis for Step 4...');
    
    const analysisResult = await AIWorkflowAnalyzer.analyzeRoleObjectives(context, allPreviousData);
    
    if (analysisResult && analysisResult.metadata?.enhancedObjectives) {
      console.log('\n✅ Analysis completed successfully!');
      console.log('- Objectives generated:', analysisResult.metadata.enhancedObjectives.length);
      
      // Extract simplified objectives
      const simplifiedObjectives = analysisResult.metadata.enhancedObjectives.map((obj: any) => obj.objective) || [];
      
      // Convert enhanced objectives to tasks
      const simplifiedTasks = analysisResult.metadata.enhancedObjectives.flatMap((obj: any) => 
        obj.dependencies?.map((dep: string) => {
          const priority = obj.priority || 'medium';
          const impactRating = priority === 'high' ? 8 : priority === 'medium' ? 6 : 4;
          const effortRating = 4;
          
          return {
            title: dep,
            description: `Supporting task for: ${obj.objective}`,
            impactRating,
            effortRating,
            estimatedHours: 10,
            priority: priority
          };
        }) || []
      ).slice(0, 5) || [];
      
      // Update AI confidence scores
      const currentAiScores = data.aiConfidenceScores || {};
      const updatedAiScores = {
        ...currentAiScores,
        autoAnalyzed: true,
        analysisTimestamp: new Date().toISOString(),
        confidence: analysisResult.overallConfidence,
        enhancedObjectives: analysisResult.metadata.enhancedObjectives,
        rawObjectives: analysisResult.metadata.rawObjectives,
        analysisMetadata: analysisResult.metadata.analysisMetadata,
        source: analysisResult.metadata.source || 'Enhanced Multi-Source Analysis'
      };
      
      // Save to database
      console.log('\n💾 Saving to database...');
      await db
        .update(sharedAnalysisWorkflowSubmissions)
        .set({
          coreObjectives: simplifiedObjectives,
          keyTasks: simplifiedTasks,
          aiConfidenceScores: updatedAiScores,
          lastModifiedAt: new Date(),
        })
        .where(eq(sharedAnalysisWorkflowSubmissions.shareToken, shareToken));
      
      console.log('\n✅ Objectives saved successfully!');
      console.log('Objectives:', simplifiedObjectives);
    } else {
      console.log('\n❌ Analysis failed or returned no objectives');
      console.log('Result:', analysisResult);
    }
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    process.exit(0);
  }
}

triggerStep4Analysis();