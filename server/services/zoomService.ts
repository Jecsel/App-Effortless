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

interface ZoomMeetingParticipant {
  id: string;
  user_id: string;
  name: string;
  user_email: string;
  join_time: string;
  leave_time: string;
  duration: number;
  attentiveness_score?: string;
}

interface ZoomParticipantsResponse {
  page_count: number;
  page_size: number;
  total_records: number;
  participants: ZoomMeetingParticipant[];
}

interface ZoomUser {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  type: number;
  status: string;
  created_at: string;
  last_login_time: string;
  timezone: string;
  verified: number;
}

interface ZoomUsersResponse {
  page_count: number;
  page_size: number;
  total_records: number;
  users: ZoomUser[];
}

import { meetingCleanupService } from './meetingCleanupService';
import { automationDebugLogger } from './automationDebugLogger';

export class ZoomService {
  private baseUrl = 'https://api.zoom.us/v2';

  async getAccessToken(accountId: string, clientId: string, clientSecret: string): Promise<string> {
    const endTimer = automationDebugLogger.startTimer('ZoomService', 'getAccessToken');
    
    try {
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
        const error = new Error(`Failed to get access token: ${response.statusText} - ${errorText}`);
        automationDebugLogger.logError('ZoomService', 'getAccessToken', error, {
          accountId,
          statusCode: response.status,
          errorText
        });
        throw error;
      }

      const data: ZoomTokenResponse = await response.json();
      endTimer();
      automationDebugLogger.logZoomSync('access_token_obtained', { 
        accountId,
        scopes: data.scope,
        expiresIn: data.expires_in 
      }, true);
      
      return data.access_token;
    } catch (error) {
      endTimer();
      throw error;
    }
  }

  async getMeetings(accessToken: string, from?: string, to?: string): Promise<ZoomMeeting[]> {
    return this.getMeetingsForUser(accessToken, 'me', from, to);
  }

  async getMeetingsForUser(accessToken: string, userId: string, from?: string, to?: string): Promise<ZoomMeeting[]> {
    const endTimer = automationDebugLogger.startTimer('ZoomService', 'getMeetingsForUser');
    
    // Enhanced pagination to handle high-volume users
    let allMeetings: any[] = [];
    let nextPageToken = '';
    let page = 1;
    const maxPages = 10; // Safety limit to prevent infinite loops

    try {
      automationDebugLogger.logZoomSync('meetings_fetch_started', {
        userId,
        from,
        to
      }, true);

      do {
        const params = new URLSearchParams({
          type: 'past',
          page_size: '300', // Increased from 30 to 300 (max allowed)
        });

        if (from) params.append('from', from);
        if (to) params.append('to', to);
        if (nextPageToken) params.append('next_page_token', nextPageToken);

        const response = await fetch(`${this.baseUrl}/users/${userId}/meetings?${params}`, {
          headers: {
            'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      });

      if (!response.ok) {
        const errorText = await response.text();
        
        throw new Error(`Failed to get meetings for user ${userId}: ${response.statusText} - ${errorText}`);
      }

      const data = await response.json();
      const pageMeetings = data.meetings || [];
      allMeetings = allMeetings.concat(pageMeetings);
      
      
      
      nextPageToken = data.next_page_token || '';
      page++;
      
      // Safety check to prevent infinite pagination
      if (page > maxPages) {
        console.warn(`⚠️ Hit pagination limit (${maxPages} pages) for user ${userId}, stopping`);
        break;
      }
      
    } while (nextPageToken && page <= maxPages);

    const meetings = allMeetings;

    // Check current processing recommendations
    const { smartMeetingProcessor } = await import('./smartMeetingProcessor');
    const recommendations = await smartMeetingProcessor.getProcessingRecommendations();
    
    if (!recommendations.shouldProceed) {
      console.warn(`⚠️ Skipping participant enhancement: ${recommendations.reason}`);
      return meetings;
    }

    // Rate-limited enhancement of meetings with participant information
    // Use dynamic batch size based on current system state
    const batchSize = recommendations.recommendedBatchSize;
    const delayBetweenBatches = recommendations.delayBetweenBatches;
    const enhancedMeetings = [];
    
    console.log(`📊 Processing with batch size: ${batchSize}, delay: ${delayBetweenBatches}ms`);
    
    for (let i = 0; i < meetings.length; i += batchSize) {
      const batch = meetings.slice(i, i + batchSize);
      
      // Process current batch
      const batchResults = await Promise.all(
        batch.map(async (meeting: any) => {
          try {
            // Add a small delay between individual requests in the batch
            await new Promise(resolve => setTimeout(resolve, 200 * (i % batchSize)));
            
            const participants = await this.getMeetingParticipants(accessToken, meeting.uuid);
            return {
              ...meeting,
              participants: participants.map(p => ({
                name: p.name,
                email: p.user_email,
                duration: p.duration,
                joinTime: p.join_time,
                leaveTime: p.leave_time
              }))
            };
          } catch (error: any) {
            // Check if it's a rate limit error
            if (error.message?.includes('429') || error.message?.includes('Too Many Requests')) {
              console.warn(`⚠️ Rate limited for meeting ${meeting.id}, marking for retry`);
              // Mark as rate limited for later retry
              await meetingCleanupService.markMeetingAsRateLimited(meeting.id.toString());
            } else if (error.message?.includes('404') || error.message?.includes('does not exist') || error.message?.includes('Meeting Not Found')) {
              console.info(`Meeting ${meeting.id} no longer exists, marking as expired`);
              // Mark as expired to avoid future processing
              await meetingCleanupService.markMeetingAsExpired(meeting.id.toString());
            } else {
              console.warn(`Failed to get participants for meeting ${meeting.id}:`, error.message);
            }
            
            // Return meeting with basic participant info if detailed fetch fails
            return {
              ...meeting,
              participants: meeting.participants?.map((p: any) => ({
                name: p.name,
                email: p.user_email || null
              })) || []
            };
          }
        })
      );
      
      enhancedMeetings.push(...batchResults);
      
      // Wait between batches to avoid rate limiting
      if (i + batchSize < meetings.length) {
        console.log(`Processing Zoom meetings: ${enhancedMeetings.length}/${meetings.length} completed`);
        await new Promise(resolve => setTimeout(resolve, delayBetweenBatches));
      }
    }

    endTimer();
    automationDebugLogger.logZoomSync('meetings_fetch_completed', {
      userId,
      totalMeetings: enhancedMeetings.length,
      batchSize,
      processingTime: Date.now()
    }, true);

    return enhancedMeetings;
    } catch (error) {
      endTimer();
      automationDebugLogger.logError('ZoomService', 'getMeetingsForUser', error as Error, {
        userId,
        from,
        to
      });
      throw error;
    }
  }

  async getMeetingParticipants(accessToken: string, meetingUuid: string): Promise<ZoomMeetingParticipant[]> {
    // URL encode the UUID to handle special characters
    const encodedUuid = encodeURIComponent(meetingUuid);
    
    const response = await fetch(`${this.baseUrl}/report/meetings/${encodedUuid}/participants`, {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      
      throw new Error(`Failed to get meeting participants: ${response.statusText} - ${errorText}`);
    }

    const data: ZoomParticipantsResponse = await response.json();
    return data.participants || [];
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
      // Split into sections by double line breaks
      const sections = transcriptText.split(/\r?\n\r?\n/);
      
      for (const section of sections) {
        const lines = section.split(/\r?\n/).filter(line => line.trim());
        
        // Skip empty sections or WEBVTT header
        if (lines.length < 3 || lines[0] === 'WEBVTT') continue;
        
        // Expected format:
        // Line 0: sequence number (1, 2, 3, etc.)
        // Line 1: timestamp (00:01:31.780 --> 00:01:32.860)
        // Line 2: speaker and text (Kit Sumabat: Hello!)
        
        if (lines.length >= 3) {
          const sequenceNumber = lines[0].trim();
          const timestampLine = lines[1].trim();
          const speakerTextLine = lines[2].trim();
          
          // Validate this looks like a proper transcript section
          if (sequenceNumber.match(/^\d+$/) && timestampLine.includes('-->') && speakerTextLine.includes(':')) {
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

  async getUsers(accessToken: string): Promise<ZoomUser[]> {
    const response = await fetch(`${this.baseUrl}/users`, {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      
      throw new Error(`Failed to get users: ${response.statusText} - ${errorText}`);
    }

    const data: ZoomUsersResponse = await response.json();
    return data.users || [];
  }

  async getCurrentUser(accessToken: string): Promise<ZoomUser> {
    const response = await fetch(`${this.baseUrl}/users/me`, {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      
      throw new Error(`Failed to get current user: ${response.statusText} - ${errorText}`);
    }

    return await response.json();
  }
}

export const zoomService = new ZoomService();
