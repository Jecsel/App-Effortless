// Fix transcript parsing for meeting 2334
import { db } from './server/db.js';
import { transcripts } from './shared/schema.js';
import { eq } from 'drizzle-orm';

// Simple transcript parser for the Joe LaBelle meeting
function parseTranscriptText(rawText) {
  const lines = rawText.split('\n').filter(line => line.trim());
  const entries = [];
  
  let currentSpeaker = null;
  let currentText = '';
  
  for (const line of lines) {
    // Skip title line
    if (line.includes('TradieVA Strategy Session') || line.includes('May 20, 2025')) {
      continue;
    }
    
    // Check if line starts with a speaker name followed by colon
    const speakerMatch = line.match(/^([^:]+):\s*(.*)$/);
    
    if (speakerMatch) {
      // Save previous entry if it exists
      if (currentSpeaker && currentText.trim()) {
        entries.push({
          speaker: currentSpeaker.trim(),
          text: currentText.trim(),
          timestamp: `${entries.length * 30}s` // Rough timestamp estimation
        });
      }
      
      // Start new entry
      currentSpeaker = speakerMatch[1];
      currentText = speakerMatch[2];
    } else if (currentSpeaker) {
      // Continue current speaker's text
      currentText += ' ' + line;
    }
  }
  
  // Add final entry
  if (currentSpeaker && currentText.trim()) {
    entries.push({
      speaker: currentSpeaker.trim(),
      text: currentText.trim(),
      timestamp: `${entries.length * 30}s`
    });
  }
  
  return entries;
}

async function fixTranscriptParsing() {
  try {
    console.log('🔄 Fetching transcript 2334...');
    
    // Get the transcript
    const transcriptRows = await db.select()
      .from(transcripts)
      .where(eq(transcripts.meetingId, 2334));
    
    if (transcriptRows.length === 0) {
      console.log('❌ No transcript found for meeting 2334');
      return;
    }
    
    const transcript = transcriptRows[0];
    console.log(`📝 Raw text length: ${transcript.rawText?.length || 0} characters`);
    
    if (!transcript.rawText) {
      console.log('❌ No raw text available');
      return;
    }
    
    // Parse the raw text into structured entries
    const parsedEntries = parseTranscriptText(transcript.rawText);
    console.log(`✅ Parsed ${parsedEntries.length} transcript entries`);
    
    // Show first few entries for verification
    console.log('\n📋 Sample entries:');
    parsedEntries.slice(0, 3).forEach((entry, i) => {
      console.log(`${i + 1}. ${entry.speaker}: ${entry.text.substring(0, 100)}...`);
    });
    
    // Update the database with parsed content
    await db.update(transcripts)
      .set({ content: parsedEntries })
      .where(eq(transcripts.meetingId, 2334));
    
    console.log('\n✅ Successfully updated transcript with parsed content');
    console.log(`📊 Total entries: ${parsedEntries.length}`);
    console.log(`👥 Speakers: ${[...new Set(parsedEntries.map(e => e.speaker))].join(', ')}`);
    
  } catch (error) {
    console.error('❌ Error fixing transcript parsing:', error);
  }
}

// Run the fix
fixTranscriptParsing().then(() => {
  console.log('🎉 Transcript parsing fix completed');
  process.exit(0);
}).catch(error => {
  console.error('💥 Fix failed:', error);
  process.exit(1);
});