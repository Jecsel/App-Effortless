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
    const lines = transcriptText.split('\n').filter(line => line.trim());
    const parsed = [];

    for (const line of lines) {
      // Basic parsing - adjust based on actual Zoom transcript format
      const timestampMatch = line.match(/(\d{2}:\d{2}:\d{2})/);
      const speakerMatch = line.match(/^([^:]+):/);
      
      if (timestampMatch && speakerMatch) {
        const timestamp = timestampMatch[1];
        const speaker = speakerMatch[1].trim();
        const text = line.replace(speakerMatch[0], '').replace(timestampMatch[0], '').trim();
        
        if (text) {
          parsed.push({
            speaker,
            text,
            timestamp,
          });
        }
      }
    }

    return parsed;
  }
}

export const zoomService = new ZoomService();
