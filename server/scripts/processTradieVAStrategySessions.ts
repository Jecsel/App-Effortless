#!/usr/bin/env tsx

import { db } from '../db.js';
import { meetings, transcripts, salesAnalyses } from '../../shared/schema.js';
import { eq, and, isNull, ilike } from 'drizzle-orm';
import { salesAnalysisService } from '../services/salesAnalysisService.js';

interface ProcessingResult {
  meetingId: number;
  title: string;
  status: 'success' | 'failed' | 'skipped';
  reason?: string;
  analysisId?: number;
  version?: number;
}

class TradieVAStrategyAnalyzer {
  private results: ProcessingResult[] = [];
  private processedCount = 0;
  private totalCount = 0;

  async run(): Promise<void> {
    console.log('🚀 Starting TradieVA Strategy Session Analysis Pipeline...\n');

    try {
      // Get all TradieVA Strategy Session meetings
      const strategyMeetings = await this.getStrategyMeetings();
      this.totalCount = strategyMeetings.length;
      
      console.log(`📊 Found ${this.totalCount} TradieVA Strategy Session meetings\n`);

      // Process each meeting
      for (const meeting of strategyMeetings) {
        await this.processMeeting(meeting);
        this.processedCount++;
        
        // Show progress
        const progress = Math.round((this.processedCount / this.totalCount) * 100);
        console.log(`📈 Progress: ${this.processedCount}/${this.totalCount} (${progress}%)\n`);
        
        // Small delay to prevent overwhelming the AI API
        await this.delay(1000);
      }

      await this.printSummary();

    } catch (error) {
      console.error('❌ Fatal error in analysis pipeline:', error);
      throw error;
    }
  }

  private async getStrategyMeetings() {
    return await db
      .select({
        id: meetings.id,
        title: meetings.title,
        zoomMeetingId: meetings.zoomMeetingId,
        startTime: meetings.startTime
      })
      .from(meetings)
      .where(
        ilike(meetings.title, '%TradieVA Strategy Session%')
      )
      .orderBy(meetings.startTime);
  }

  private async processMeeting(meeting: { id: number; title: string; zoomMeetingId: string; startTime: Date | null }) {
    console.log(`🎯 Processing: ${meeting.title} (ID: ${meeting.id})`);

    try {
      // Check if analysis already exists
      const existingAnalysis = await db
        .select({ id: salesAnalyses.id, version: salesAnalyses.version })
        .from(salesAnalyses)
        .where(eq(salesAnalyses.meetingId, meeting.id))
        .orderBy(salesAnalyses.version)
        .limit(1);

      if (existingAnalysis.length > 0) {
        console.log(`   ⏭️  Skipping - Analysis already exists (v${existingAnalysis[0].version})`);
        this.results.push({
          meetingId: meeting.id,
          title: meeting.title,
          status: 'skipped',
          reason: `Analysis v${existingAnalysis[0].version} already exists`,
          analysisId: existingAnalysis[0].id,
          version: existingAnalysis[0].version
        });
        return;
      }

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
          status: 'failed',
          reason: 'No adequate transcript available'
        });
        return;
      }

      console.log(`   🤖 Running AI analysis on ${transcript[0].rawText.length} characters of transcript...`);

      // Perform AI analysis
      const analysis = await salesAnalysisService.analyzeTradieVAMeeting(transcript[0].rawText);

      if (!analysis) {
        throw new Error('AI analysis returned null');
      }

      // Save analysis to database with versioning
      const savedAnalysis = await db
        .insert(salesAnalyses)
        .values({
          meetingId: meeting.id,
          version: 1,
          currentChallenges: analysis.currentChallenges,
          companyValues: analysis.companyValues,
          roleSpecifications: analysis.roleSpecifications,
          jobDescription: analysis.jobDescription,
          talentProfile: analysis.talentProfile,
          overallConfidence: analysis.overallConfidence,
          missingInformation: analysis.missingInformation
        })
        .returning({ id: salesAnalyses.id });

      console.log(`   ✅ Analysis completed successfully (Analysis ID: ${savedAnalysis[0].id})`);
      console.log(`   📊 Overall Confidence: ${Math.round(analysis.overallConfidence)}%`);

      this.results.push({
        meetingId: meeting.id,
        title: meeting.title,
        status: 'success',
        analysisId: savedAnalysis[0].id,
        version: 1
      });

    } catch (error) {
      console.log(`   ❌ Analysis failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
      this.results.push({
        meetingId: meeting.id,
        title: meeting.title,
        status: 'failed',
        reason: error instanceof Error ? error.message : 'Unknown error'
      });
    }
  }

  private async printSummary() {
    console.log('\n' + '='.repeat(80));
    console.log('📋 PROCESSING SUMMARY');
    console.log('='.repeat(80));

    const successful = this.results.filter(r => r.status === 'success');
    const failed = this.results.filter(r => r.status === 'failed');
    const skipped = this.results.filter(r => r.status === 'skipped');

    console.log(`✅ Successful analyses: ${successful.length}`);
    console.log(`❌ Failed analyses: ${failed.length}`);
    console.log(`⏭️  Skipped (already analyzed): ${skipped.length}`);
    console.log(`📊 Total processed: ${this.results.length}`);

    if (successful.length > 0) {
      console.log('\n🎉 Successfully Analyzed Meetings:');
      successful.forEach(result => {
        console.log(`   • ${result.title} (ID: ${result.meetingId}, Analysis: ${result.analysisId})`);
      });
    }

    if (failed.length > 0) {
      console.log('\n❌ Failed Meetings:');
      failed.forEach(result => {
        console.log(`   • ${result.title} (ID: ${result.meetingId}) - ${result.reason}`);
      });
    }

    if (skipped.length > 0) {
      console.log('\n⏭️  Skipped Meetings:');
      skipped.forEach(result => {
        console.log(`   • ${result.title} (ID: ${result.meetingId}) - ${result.reason}`);
      });
    }

    // Update database stats
    const totalAnalyses = await db.select().from(salesAnalyses);
    console.log(`\n📈 Total Sales Analyses in Database: ${totalAnalyses.length}`);
    
    console.log('\n🏁 TradieVA Strategy Session Analysis Pipeline Complete!');
  }

  private async delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// Run the analyzer
async function main() {
  try {
    const analyzer = new TradieVAStrategyAnalyzer();
    await analyzer.run();
    process.exit(0);
  } catch (error) {
    console.error('💥 Pipeline failed:', error);
    process.exit(1);
  }
}

// Execute if run directly  
main();

export { TradieVAStrategyAnalyzer };