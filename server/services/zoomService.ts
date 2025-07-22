interface ZoomTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  scope: string;
}

interface ZoomMeeting {
  uuid: string;
  id: number;
  topic: string;
  start_time: string;
  duration: number;
  total_size: number;
  participants: Array<{
    name: string;
    user_email?: string;
  }>;
}

interface ZoomMeetingRecording {
  recording_files: Array<{
    recording_type: string;
    file_type: string;
    download_url: string;
  }>;
}

interface ZoomTranscriptFile {
  download_url: string;
  file_type: string;
  recording_type: string;
}

export class ZoomService {
  private baseUrl = 'https://api.zoom.us/v2';

  async getAccessToken(accountId: string, clientId: string, clientSecret: string): Promise<string> {
    const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    
    const response = await fetch('https://zoom.us/oauth/token', {
      method: 'POST',
      headers: {
        'Authorization': `Basic ${credentials}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: `grant_type=account_credentials&account_id=${accountId}`,
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`Zoom OAuth Error: ${response.status} ${response.statusText}`, errorText);
      throw new Error(`Failed to get access token: ${response.statusText} - ${errorText}`);
    }

    const data: ZoomTokenResponse = await response.json();
    return data.access_token;
  }

  async getMeetings(accessToken: string, from?: string, to?: string): Promise<ZoomMeeting[]> {
    const params = new URLSearchParams({
      type: 'past',
      page_size: '30',
    });

    if (from) params.append('from', from);
    if (to) params.append('to', to);

    const response = await fetch(`${this.baseUrl}/users/me/meetings?${params}`, {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`Zoom API Error: ${response.status} ${response.statusText}`, errorText);
      throw new Error(`Failed to get meetings: ${response.statusText} - ${errorText}`);
    }

    const data = await response.json();
    return data.meetings || [];
  }

  async getMeetingRecordings(accessToken: string, meetingId: string): Promise<ZoomMeetingRecording> {
    const response = await fetch(`${this.baseUrl}/meetings/${meetingId}/recordings`, {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error(`Zoom Recording API Error for meeting ${meetingId}: ${response.status} ${response.statusText}`, errorText);
      throw new Error(`Failed to get meeting recordings: ${response.statusText} - ${errorText}`);
    }

    return await response.json();
  }

  async downloadTranscript(downloadUrl: string, accessToken: string): Promise<string> {
    const response = await fetch(downloadUrl, {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to download transcript: ${response.statusText}`);
    }

    return await response.text();
  }

  async getTranscriptForMeeting(accessToken: string, meetingId: string): Promise<string | null> {
    try {
      const recordings = await this.getMeetingRecordings(accessToken, meetingId);
      
      const transcriptFile = recordings.recording_files.find(
        file => file.recording_type === 'transcript' || file.file_type === 'TRANSCRIPT'
      );

      if (!transcriptFile?.download_url) {
        return null;
      }

      return await this.downloadTranscript(transcriptFile.download_url, accessToken);
    } catch (error) {
      console.error('Error getting transcript:', error);
      return null;
    }
  }

  parseTranscript(transcriptText: string): Array<{
    speaker: string;
    text: string;
    timestamp: string;
    duration?: number;
  }> {
    const parsed = [];
    
    // Handle WEBVTT format from Zoom
    if (transcriptText.includes('WEBVTT')) {
      // Split into numbered sections
      const sections = transcriptText.split(/\r?\n\r?\n/).filter(section => section.trim());
      
      for (const section of sections) {
        const lines = section.split(/\r?\n/).filter(line => line.trim());
        
        // Skip if no lines or just WEBVTT header
        if (lines.length === 0 || lines[0] === 'WEBVTT') continue;
        
        let timestampLine = '';
        let speakerTextLine = '';
        
        // Find timestamp and speaker lines
        for (const line of lines) {
          if (line.includes('-->')) {
            timestampLine = line;
          } else if (line.includes(':') && !line.match(/^\d+$/) && !line.includes('-->')) {
            speakerTextLine = line;
            break; // Take the first speaker line found
          }
        }
        
        if (timestampLine && speakerTextLine) {
          // Extract timestamp (take start time)
          const startTime = timestampLine.split('-->')[0].trim();
          const timeMatch = startTime.match(/(\d{2}:\d{2}:\d{2})/);
          const timestamp = timeMatch ? timeMatch[1] : startTime;
          
          // Extract speaker and text
          const colonIndex = speakerTextLine.indexOf(':');
          if (colonIndex > 0) {
            const speaker = speakerTextLine.substring(0, colonIndex).trim();
            const text = speakerTextLine.substring(colonIndex + 1).trim();
            
            if (speaker && text) {
              parsed.push({
                speaker,
                text,
                timestamp,
              });
            }
          }
        }
      }
    } else {
      // Fallback for other formats
      const lines = transcriptText.split('\n').filter(line => line.trim());
      
      for (const line of lines) {
        const timestampMatch = line.match(/(\d{2}:\d{2}:\d{2})/);
        const speakerMatch = line.match(/^([^:]+):\s*(.+)/);

        if (timestampMatch && speakerMatch) {
          parsed.push({
            speaker: speakerMatch[1].trim(),
            text: speakerMatch[2].trim(),
            timestamp: timestampMatch[1],
          });
        }
      }
    }

    return parsed;
  }
}

export const zoomService = new ZoomService();
