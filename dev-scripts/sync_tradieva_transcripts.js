// Script to manually sync TradieVA Strategy Session transcripts
import { db } from './server/db.js';
import { transcripts, meetings } from './shared/schema.js';
import { eq, and, isNull, sql } from 'drizzle-orm';

const zoomAccountService = {
  async getAccessToken() {
    // Using server-to-server credentials from environment
    const accountId = process.env.ZOOM_ACCOUNT_ID;
    const clientId = process.env.ZOOM_CLIENT_ID;
    const clientSecret = process.env.ZOOM_CLIENT_SECRET;
    
    if (!accountId || !clientId || !clientSecret) {
      throw new Error('Missing Zoom credentials in environment');
    }
    
    const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    const tokenUrl = `https://zoom.us/oauth/token?grant_type=account_credentials&account_id=${accountId}`;
    
    const response = await fetch(tokenUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded'
      }
    });
    
    if (!response.ok) {
      throw new Error(`Failed to get access token: ${response.statusText}`);
    }
    
    const data = await response.json();
    return data.access_token;
  },

  async getMeetingRecordings(accessToken, zoomMeetingId) {
    try {
      const encodedMeetingId = encodeURIComponent(zoomMeetingId);
      const response = await fetch(`https://api.zoom.us/v2/meetings/${encodedMeetingId}/recordings`, {
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        if (response.status === 404) {
          console.log(`No recordings found for meeting ${zoomMeetingId}`);
          return null;
        }
        throw new Error(`Failed to get recordings: ${response.status} ${response.statusText}`);
      }

      return await response.json();
    } catch (error) {
      console.error(`Error getting recordings for ${zoomMeetingId}:`, error.message);
      return null;
    }
  },

  async downloadTranscript(transcriptUrl, accessToken) {
    try {
      const response = await fetch(transcriptUrl, {
        headers: {
          'Authorization': `Bearer ${accessToken}`
        }
      });

      if (!response.ok) {
        throw new Error(`Failed to download transcript: ${response.statusText}`);
      }

      return await response.text();
    } catch (error) {
      console.error('Error downloading transcript:', error);
      return null;
    }
  }
};

async function syncTradieVATranscripts() {
  try {
    console.log('Getting access token...');
    const accessToken = await zoomAccountService.getAccessToken();
    console.log('✓ Got access token');
    
    // Get TradieVA Strategy Session meetings without transcripts
    console.log('Fetching meetings without transcripts...');
    const meetingsWithoutTranscripts = await db
      .select({
        id: meetings.id,
        title: meetings.title,
        zoomMeetingId: meetings.zoomMeetingId,
        startTime: meetings.startTime
      })
      .from(meetings)
      .leftJoin(transcripts, eq(meetings.id, transcripts.meetingId))
      .where(and(
        sql`LOWER(${meetings.title}) LIKE '%tradieva strategy session%'`,
        isNull(transcripts.id)
      ));
    
    console.log(`Found ${meetingsWithoutTranscripts.length} TradieVA Strategy Sessions without transcripts`);
    
    let syncCount = 0;
    let skipCount = 0;
    
    for (const meeting of meetingsWithoutTranscripts) {
      console.log(`\nChecking: ${meeting.title}`);
      console.log(`Zoom Meeting ID: ${meeting.zoomMeetingId}`);
      
      // Get recordings for this meeting
      const recordings = await zoomAccountService.getMeetingRecordings(accessToken, meeting.zoomMeetingId);
      
      if (!recordings || !recordings.recording_files) {
        console.log('❌ No recordings found');
        skipCount++;
        continue;
      }
      
      // Look for transcript file
      const transcriptFile = recordings.recording_files.find(
        file => file.file_type === 'TRANSCRIPT' || file.recording_type === 'transcript'
      );
      
      if (!transcriptFile) {
        console.log('❌ No transcript file in recordings');
        skipCount++;
        continue;
      }
      
      console.log('✓ Found transcript file, downloading...');
      
      // Download transcript content
      const transcriptContent = await zoomAccountService.downloadTranscript(
        transcriptFile.download_url,
        accessToken
      );
      
      if (!transcriptContent) {
        console.log('❌ Failed to download transcript content');
        skipCount++;
        continue;
      }
      
      // Parse VTT transcript
      const parsedTranscript = parseVTTTranscript(transcriptContent);
      
      if (!parsedTranscript || parsedTranscript.length === 0) {
        console.log('❌ Failed to parse transcript');
        skipCount++;
        continue;
      }
      
      // Save to database
      await db.insert(transcripts).values({
        meetingId: meeting.id,
        content: parsedTranscript,
        rawText: transcriptContent
      });
      
      console.log(`✅ Synced transcript (${parsedTranscript.length} entries)`);
      syncCount++;
      
      // Small delay to avoid rate limits
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    
    console.log(`\n📊 Sync Complete:`);
    console.log(`   ✅ Synced: ${syncCount}`);
    console.log(`   ❌ Skipped: ${skipCount}`);
    
  } catch (error) {
    console.error('Sync failed:', error);
  }
}

function parseVTTTranscript(vttContent) {
  try {
    const lines = vttContent.split('\n');
    const entries = [];
    let currentEntry = null;
    
    for (const line of lines) {
      const trimmedLine = line.trim();
      
      // Skip WEBVTT header and empty lines
      if (!trimmedLine || trimmedLine === 'WEBVTT') continue;
      
      // Check if line contains timestamp
      if (trimmedLine.includes('-->')) {
        const timestamp = trimmedLine.split(' --> ')[0];
        currentEntry = { timestamp, text: '', speaker: 'Unknown' };
        continue;
      }
      
      // Check if line contains speaker information
      if (currentEntry && (trimmedLine.includes(':') || trimmedLine.includes('Speaker'))) {
        const speakerMatch = trimmedLine.match(/^([^:]+):/);
        if (speakerMatch) {
          currentEntry.speaker = speakerMatch[1].trim();
          currentEntry.text = trimmedLine.substring(speakerMatch[0].length).trim();
        } else {
          currentEntry.text += (currentEntry.text ? ' ' : '') + trimmedLine;
        }
        
        // Add entry when we have complete info
        if (currentEntry.text && currentEntry.timestamp) {
          entries.push({ ...currentEntry });
          currentEntry = null;
        }
      } else if (currentEntry) {
        currentEntry.text += (currentEntry.text ? ' ' : '') + trimmedLine;
      }
    }
    
    return entries;
  } catch (error) {
    console.error('Error parsing VTT:', error);
    return [];
  }
}

// sql already imported above

// Run the sync
syncTradieVATranscripts().then(() => {
  console.log('Script finished');
  process.exit(0);
}).catch(error => {
  console.error('Script failed:', error);
  process.exit(1);
});