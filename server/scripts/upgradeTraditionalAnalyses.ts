#!/usr/bin/env tsx

import { db } from '../db.js';
import { meetings, transcripts, salesAnalyses, analyses } from '../../shared/schema.js';
import { eq, and, isNull } from 'drizzle-orm';
import { salesAnalysisService } from '../services/salesAnalysisService.js';

interface UpgradeResult {
  meetingId: number;
  title: string;
  status: 'success' | 'failed' | 'no_transcript';
  reason?: string;
  newAnalysisId?: number;
  version: number;
}

class TraditionalAnalysisUpgrader {
  private results: UpgradeResult[] = [];
  private processedCount = 0;
  private totalCount = 0;

  async run(): Promise<void> {
    console.log('🔄 Starting Traditional Analysis Upgrade Pipeline...\n');

    try {
      // Find meetings with traditional analyses but no TradieVA analyses
      const candidateMeetings = await this.getCandidateMeetings();
      this.totalCount = candidateMeetings.length;
      
      console.log(`📊 Found ${this.totalCount} meetings with traditional analysis but no TradieVA analysis\n`);

      if (this.totalCount === 0) {
        console.log('✅ All meetings with traditional analysis already have TradieVA analysis\n');
        return;
      }

      // Process each meeting
      for (const meeting of candidateMeetings) {
        await this.upgradeMeeting(meeting);
        this.processedCount++;
        
        // Show progress
        const progress = Math.round((this.processedCount / this.totalCount) * 100);
        console.log(`📈 Progress: ${this.processedCount}/${this.totalCount} (${progress}%)\n`);
        
        // Small delay to prevent overwhelming the AI API
        await this.delay(1000);
      }

      await this.printSummary();

    } catch (error) {
      console.error('❌ Fatal error in upgrade pipeline:', error);
      throw error;
    }
  }

  private async getCandidateMeetings() {
    return await db
      .select({
        id: meetings.id,
        title: meetings.title,
        zoomMeetingId: meetings.zoomMeetingId,
        startTime: meetings.startTime
      })
      .from(meetings)
      .innerJoin(analyses, eq(meetings.id, analyses.meetingId))
      .leftJoin(salesAnalyses, eq(meetings.id, salesAnalyses.meetingId))
      .where(isNull(salesAnalyses.meetingId))
      .orderBy(meetings.startTime);
  }

  private async upgradeMeeting(meeting: { id: number; title: string; zoomMeetingId: string; startTime: Date | null }) {
    console.log(`🎯 Upgrading: ${meeting.title} (ID: ${meeting.id})`);

    try {
      // Get transcript
      const transcript = await db
        .select({ rawText: transcripts.rawText })
        .from(transcripts)
        .where(eq(transcripts.meetingId, meeting.id))
        .limit(1);

      if (!transcript.length || !transcript[0].rawText || transcript[0].rawText.length < 1000) {
        console.log(`   ❌ No adequate transcript found (${transcript[0]?.rawText?.length || 0} chars)`);
        this.results.push({
          meetingId: meeting.id,
          title: meeting.title,
          status: 'no_transcript',
          reason: 'No adequate transcript available',
          version: 1
        });
        return;
      }

      console.log(`   🤖 Running TradieVA AI analysis on ${transcript[0].rawText.length} characters...`);

      // Perform AI analysis
      const analysis = await salesAnalysisService.analyzeTradieVAMeeting(transcript[0].rawText);

      if (!analysis) {
        throw new Error('AI analysis returned null');
      }

      // Save as version 2 analysis (preserving original traditional analysis)
      const savedAnalysis = await db
        .insert(salesAnalyses)
        .values({
          meetingId: meeting.id,
          version: 2, // Version 2 for upgraded analyses
          currentChallenges: analysis.currentChallenges,
          companyValues: analysis.companyValues,
          roleSpecifications: analysis.roleSpecifications,
          jobDescription: analysis.jobDescription,
          talentProfile: analysis.talentProfile,
          overallConfidence: analysis.overallConfidence,
          missingInformation: analysis.missingInformation
        })
        .returning({ id: salesAnalyses.id });

      console.log(`   ✅ TradieVA analysis completed (Analysis ID: ${savedAnalysis[0].id}, Version: 2)`);
      console.log(`   📊 Overall Confidence: ${Math.round(analysis.overallConfidence)}%`);
      console.log(`   💾 Traditional analysis preserved as original version`);

      this.results.push({
        meetingId: meeting.id,
        title: meeting.title,
        status: 'success',
        newAnalysisId: savedAnalysis[0].id,
        version: 2
      });

    } catch (error) {
      console.log(`   ❌ Upgrade failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      this.results.push({
        meetingId: meeting.id,
        title: meeting.title,
        status: 'failed',
        reason: error instanceof Error ? error.message : 'Unknown error',
        version: 1
      });
    }
  }

  private async printSummary() {
    console.log('\n' + '='.repeat(80));
    console.log('📋 UPGRADE SUMMARY');
    console.log('='.repeat(80));

    const successful = this.results.filter(r => r.status === 'success');
    const failed = this.results.filter(r => r.status === 'failed');
    const noTranscript = this.results.filter(r => r.status === 'no_transcript');

    console.log(`✅ Successfully upgraded: ${successful.length}`);
    console.log(`❌ Failed upgrades: ${failed.length}`);
    console.log(`📝 No transcript available: ${noTranscript.length}`);
    console.log(`📊 Total processed: ${this.results.length}`);

    if (successful.length > 0) {
      console.log('\n🎉 Successfully Upgraded Meetings:');
      successful.forEach(result => {
        console.log(`   • ${result.title} (ID: ${result.meetingId}) → TradieVA Analysis: ${result.newAnalysisId} (v${result.version})`);
      });
    }

    if (failed.length > 0) {
      console.log('\n❌ Failed Upgrades:');
      failed.forEach(result => {
        console.log(`   • ${result.title} (ID: ${result.meetingId}) - ${result.reason}`);
      });
    }

    if (noTranscript.length > 0) {
      console.log('\n📝 No Transcript Available:');
      noTranscript.forEach(result => {
        console.log(`   • ${result.title} (ID: ${result.meetingId})`);
      });
    }

    // Update database stats
    const totalSalesAnalyses = await db.select().from(salesAnalyses);
    const version1Count = totalSalesAnalyses.filter(a => a.version === 1).length;
    const version2Count = totalSalesAnalyses.filter(a => a.version === 2).length;
    
    console.log(`\n📈 Sales Analysis Database Stats:`);
    console.log(`   • Version 1 (Original): ${version1Count}`);
    console.log(`   • Version 2 (Upgraded): ${version2Count}`);
    console.log(`   • Total: ${totalSalesAnalyses.length}`);
    
    console.log('\n🏁 Traditional Analysis Upgrade Complete!');
  }

  private async delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Run the upgrader
async function main() {
  try {
    const upgrader = new TraditionalAnalysisUpgrader();
    await upgrader.run();
    process.exit(0);
  } catch (error) {
    console.error('💥 Upgrade pipeline failed:', error);
    process.exit(1);
  }
}

// Execute
main();

export { TraditionalAnalysisUpgrader };