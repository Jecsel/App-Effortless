import axios from 'axios';
import { db } from '../db';
import { meetings, transcripts } from '../../shared/schema';
import { eq, sql } from 'drizzle-orm';
import { SharedAnalysisLogger } from '../utils/logger';

class TranscriptService {
  private async getZoomAccessToken(): Promise<string> {
    const accountId = process.env.ZOOM_ACCOUNT_ID;
    const clientId = process.env.ZOOM_CLIENT_ID;
    const clientSecret = process.env.ZOOM_CLIENT_SECRET;

    if (!accountId || !clientId || !clientSecret) {
      throw new Error('Zoom credentials not configured');
    }

    const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    
    const response = await axios.post('https://zoom.us/oauth/token', 
      `grant_type=account_credentials&account_id=${accountId}`,
      {
        headers: {
          'Authorization': `Basic ${credentials}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
      }
    );

    return response.data.access_token;
  }

  async fetchMeetingTranscript(meetingId: string): Promise<any> {
    try {
      const accessToken = await this.getZoomAccessToken();
      
      // Get meeting recordings first
      const recordingsResponse = await axios.get(
        `https://api.zoom.us/v2/meetings/${meetingId}/recordings`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        }
      );

      const recordings = recordingsResponse.data.recording_files || [];
      
      // Find transcript file (VTT format)
      const transcriptFile = recordings.find((file: any) => 
        file.file_type === 'TRANSCRIPT' || file.recording_type === 'audio_transcript'
      );

      if (!transcriptFile || !transcriptFile.download_url) {
        SharedAnalysisLogger.info(`No transcript file found for meeting ${meetingId}`);
        return null;
      }

      // Download the transcript file
      const transcriptResponse = await axios.get(transcriptFile.download_url, {
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      return this.parseVTTTranscript(transcriptResponse.data);
    } catch (error) {
      console.error(`Error fetching transcript for meeting ${meetingId}:`, error);
      return null;
    }
  }

  private parseVTTTranscript(vttContent: string): Array<{speaker: string; text: string; timestamp: string; duration?: number}> {
    if (!vttContent || typeof vttContent !== 'string') {
      return [];
    }

    const lines = vttContent.split('\n');
    const entries: Array<{speaker: string; text: string; timestamp: string; duration?: number}> = [];
    
    let currentEntry: any = null;
    
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      
      // Skip WEBVTT header and empty lines
      if (!line || line === 'WEBVTT' || line.startsWith('NOTE')) {
        continue;
      }
      
      // Check if line is a timestamp (format: 00:00:10.500 --> 00:00:15.200)
      if (line.includes('-->')) {
        const [start, end] = line.split('-->').map(t => t.trim());
        if (currentEntry) {
          entries.push(currentEntry);
        }
        currentEntry = {
          timestamp: start,
          duration: this.calculateDuration(start, end),
          speaker: 'Participant',
          text: ''
        };
        continue;
      }
      
      // If we have an active entry, this should be the text content
      if (currentEntry && line) {
        // Some VTT files include speaker names in the format "Speaker Name: text"
        if (line.includes(':') && !line.match(/^\d/)) {
          const colonIndex = line.indexOf(':');
          const potentialSpeaker = line.substring(0, colonIndex).trim();
          const text = line.substring(colonIndex + 1).trim();
          
          // Only treat as speaker if it looks like a name (not a time or technical info)
          if (potentialSpeaker.length < 50 && !potentialSpeaker.includes('-->')) {
            currentEntry.speaker = potentialSpeaker;
            currentEntry.text = text;
          } else {
            currentEntry.text = line;
          }
        } else {
          currentEntry.text += (currentEntry.text ? ' ' : '') + line;
        }
      }
    }
    
    // Don't forget the last entry
    if (currentEntry) {
      entries.push(currentEntry);
    }
    
    return entries.filter(entry => entry.text && entry.text.trim().length > 0);
  }

  private calculateDuration(start: string, end: string): number {
    const parseTime = (timeStr: string) => {
      const [time, ms] = timeStr.split('.');
      const [hours, minutes, seconds] = time.split(':').map(Number);
      return hours * 3600 + minutes * 60 + seconds + (ms ? parseInt(ms) / 1000 : 0);
    };
    
    return parseTime(end) - parseTime(start);
  }

  async syncTranscriptForMeeting(meetingId: number): Promise<boolean> {
    try {
      // Get meeting details from database
      const meeting = await db.select()
        .from(meetings)
        .where(eq(meetings.id, meetingId))
        .limit(1);

      if (meeting.length === 0) {
        SharedAnalysisLogger.info(`Meeting ${meetingId} not found in database`);
        return false;
      }

      const zoomMeetingId = meeting[0].zoomMeetingId;
      if (!zoomMeetingId) {
        SharedAnalysisLogger.info(`Meeting ${meetingId} has no Zoom meeting ID`);
        return false;
      }

      // Fetch transcript from Zoom
      const transcriptContent = await this.fetchMeetingTranscript(zoomMeetingId);
      
      if (!transcriptContent || transcriptContent.length === 0) {
        SharedAnalysisLogger.info(`No transcript content available for meeting ${meetingId}`);
        return false;
      }

      // Generate raw text version
      const rawText = transcriptContent
        .map((entry: any) => `${entry.speaker}: ${entry.text}`)
        .join('\n');

      // Check if transcript already exists
      const existingTranscript = await db.select()
        .from(transcripts)
        .where(eq(transcripts.meetingId, meetingId))
        .limit(1);

      if (existingTranscript.length > 0) {
        // Update existing transcript
        await db.update(transcripts)
          .set({
            content: transcriptContent,
            rawText: rawText,
          })
          .where(eq(transcripts.meetingId, meetingId));
      } else {
        // Insert new transcript
        await db.insert(transcripts)
          .values({
            meetingId: meetingId,
            content: transcriptContent,
            rawText: rawText,
          });
      }

      SharedAnalysisLogger.info(`Successfully synced transcript for meeting ${meetingId}`);
      return true;
    } catch (error) {
      SharedAnalysisLogger.error(`Error syncing transcript for meeting ${meetingId}:`, error);
      return false;
    }
  }

  async syncAllMeetingTranscripts(): Promise<{synced: number; failed: number}> {
    try {
      // Get all meetings that don't have transcripts yet
      const meetingsWithoutTranscripts = await db.select({
        id: meetings.id,
        title: meetings.title,
        zoomMeetingId: meetings.zoomMeetingId
      })
      .from(meetings)
      .leftJoin(transcripts, eq(meetings.id, transcripts.meetingId))
      .where(sql`${transcripts.id} IS NULL`);

      SharedAnalysisLogger.info(`Found ${meetingsWithoutTranscripts.length} meetings without transcripts`);

      let synced = 0;
      let failed = 0;

      for (const meeting of meetingsWithoutTranscripts) {
        const success = await this.syncTranscriptForMeeting(meeting.id);
        if (success) {
          synced++;
        } else {
          failed++;
        }

        // Add delay to avoid rate limiting
        await new Promise(resolve => setTimeout(resolve, 1000));
      }

      return { synced, failed };
    } catch (error) {
      console.error('Error syncing all meeting transcripts:', error);
      throw error;
    }
  }
}

export const transcriptService = new TranscriptService();