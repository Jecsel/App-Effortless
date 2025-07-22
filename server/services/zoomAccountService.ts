import { db } from '../db.js';
import { zoomCredentials, zoomAccountUsers, meetings, transcripts, InsertZoomAccountUsers } from '../../shared/schema.js';
import { eq, and } from 'drizzle-orm';

interface ZoomUser {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  display_name: string;
  type: number; // 1=Basic, 2=Licensed, 3=On-prem
  status: string; // active, inactive, pending
  department?: string;
}

interface ZoomUsersResponse {
  page_count: number;
  page_number: number;
  page_size: number;
  total_records: number;
  users: ZoomUser[];
}

interface ZoomRecording {
  uuid: string;
  id: number;
  account_id: string;
  host_id: string;
  host_email: string;
  topic: string;
  type: number;
  start_time: string;
  duration: number;
  total_size: number;
  recording_count: number;
  share_url?: string;
  recording_files?: Array<{
    id: string;
    meeting_id: string;
    recording_start: string;
    recording_end: string;
    file_type: string;
    file_size: number;
    play_url?: string;
    download_url?: string;
  }>;
}

interface ZoomRecordingsResponse {
  from: string;
  to: string;
  page_count: number;
  page_number: number;
  page_size: number;
  total_records: number;
  meetings: ZoomRecording[];
}

export class ZoomAccountService {
  private async makeZoomRequest(endpoint: string, accessToken: string): Promise<any> {
    const response = await fetch(`https://api.zoom.us/v2${endpoint}`, {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: 'Unknown error' }));
      throw new Error(`Zoom API error: ${error.message || response.statusText}`);
    }

    return response.json();
  }

  async syncAccountUsers(userId: number): Promise<{ success: boolean; users: ZoomUser[]; message: string }> {
    try {
      // Get account-level credentials from environment secrets
      const accountId = process.env.ZOOM_ACCOUNT_ID;
      const clientId = process.env.ZOOM_CLIENT_ID;
      const clientSecret = process.env.ZOOM_CLIENT_SECRET;
      
      if (!accountId || !clientId || !clientSecret) {
        return { success: false, users: [], message: 'Zoom credentials not configured in Secrets' };
      }

      // Generate fresh access token using server-to-server OAuth
      const tokenResponse = await fetch('https://zoom.us/oauth/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Authorization': `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`
        },
        body: `grant_type=account_credentials&account_id=${accountId}`
      });

      if (!tokenResponse.ok) {
        const errorText = await tokenResponse.text();
        console.error('Failed to get Zoom access token:', errorText);
        return { success: false, users: [], message: 'Failed to authenticate with Zoom API' };
      }

      const tokenData = await tokenResponse.json();
      const accessToken = tokenData.access_token;
      
      // Fetch all users from the Zoom account
      let allUsers: ZoomUser[] = [];
      let pageNumber = 1;
      let hasMorePages = true;

      while (hasMorePages) {
        const response: ZoomUsersResponse = await this.makeZoomRequest(
          `/users?status=active&page_size=300&page_number=${pageNumber}`,
          accessToken
        );

        allUsers = allUsers.concat(response.users);
        
        hasMorePages = response.page_number < response.page_count;
        pageNumber++;
      }

      // Store users in database using the account ID from secrets
      
      for (const user of allUsers) {
        const userData: InsertZoomAccountUsers = {
          zoomAccountId: accountId,
          zoomUserId: user.id,
          email: user.email,
          firstName: user.first_name,
          lastName: user.last_name,
          displayName: user.display_name,
          userType: this.mapUserType(user.type),
          status: user.status,
          department: user.department,
        };

        // Check if user already exists
        const existingUser = await db
          .select()
          .from(zoomAccountUsers)
          .where(and(
            eq(zoomAccountUsers.zoomAccountId, accountId),
            eq(zoomAccountUsers.zoomUserId, user.id)
          ))
          .limit(1);

        if (existingUser.length > 0) {
          // Update existing user
          await db
            .update(zoomAccountUsers)
            .set({
              email: userData.email,
              firstName: userData.firstName,
              lastName: userData.lastName,
              displayName: userData.displayName,
              userType: userData.userType,
              status: userData.status,
              department: userData.department,
              lastSyncedAt: new Date(),
              updatedAt: new Date(),
            })
            .where(and(
              eq(zoomAccountUsers.zoomAccountId, accountId),
              eq(zoomAccountUsers.zoomUserId, user.id)
            ));
        } else {
          // Insert new user
          await db.insert(zoomAccountUsers).values(userData);
        }
      }

      return { 
        success: true, 
        users: allUsers, 
        message: `Successfully synced ${allUsers.length} users from account` 
      };

    } catch (error) {
      console.error('Error syncing account users:', error);
      return { 
        success: false, 
        users: [], 
        message: error instanceof Error ? error.message : 'Unknown error occurred' 
      };
    }
  }

  async syncAllUsersRecordings(userId: number, dateFrom?: string, dateTo?: string, fileTypes?: string[]): Promise<{ success: boolean; meetings: any[]; message: string }> {
    try {
      // Get account-level credentials from environment secrets
      const accountId = process.env.ZOOM_ACCOUNT_ID;
      const clientId = process.env.ZOOM_CLIENT_ID;
      const clientSecret = process.env.ZOOM_CLIENT_SECRET;
      
      if (!accountId || !clientId || !clientSecret) {
        return { success: false, meetings: [], message: 'Zoom credentials not configured in Secrets' };
      }

      // Generate fresh access token using server-to-server OAuth
      const tokenResponse = await fetch('https://zoom.us/oauth/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          'Authorization': `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`
        },
        body: `grant_type=account_credentials&account_id=${accountId}`
      });

      if (!tokenResponse.ok) {
        const errorText = await tokenResponse.text();
        console.error('Failed to get Zoom access token:', errorText);
        return { success: false, meetings: [], message: 'Failed to authenticate with Zoom API' };
      }

      const tokenData = await tokenResponse.json();
      const accessToken = tokenData.access_token;

      // Get all users for this account
      const accountUsers = await db
        .select()
        .from(zoomAccountUsers)
        .where(eq(zoomAccountUsers.zoomAccountId, accountId));

      if (!accountUsers.length) {
        return { success: false, meetings: [], message: 'No users found. Please sync account users first.' };
      }

      // Set date range (default to last 30 days)
      const fromDate = dateFrom || new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      const toDate = dateTo || new Date().toISOString().split('T')[0];

      let allMeetings: any[] = [];

      // Fetch recordings for each user
      for (const user of accountUsers) {
        try {
          console.log(`Fetching recordings for user: ${user.email} (${user.zoomUserId})`);
          
          const response: ZoomRecordingsResponse = await this.makeZoomRequest(
            `/users/${user.zoomUserId}/recordings?from=${fromDate}&to=${toDate}&page_size=300`,
            accessToken
          );

          if (response.meetings && response.meetings.length > 0) {
            // Store meetings in database with transcript download attempt
            for (const meeting of response.meetings) {
              const meetingData = {
                userId: userId,
                zoomUserId: user.zoomUserId,
                zoomAccountId: accountId,
                zoomMeetingId: meeting.uuid,
                title: meeting.topic,
                startTime: new Date(meeting.start_time),
                duration: meeting.duration * 60, // Convert minutes to seconds
                participants: [], // Will be populated when we fetch participant details
                status: 'pending' as const,
              };

              // Insert meeting if it doesn't exist
              const insertResult = await db
                .insert(meetings)
                .values(meetingData)
                .onConflictDoNothing()
                .returning({ id: meetings.id });

              // If meeting was inserted (new meeting), try to download transcript
              if (insertResult.length > 0) {
                const meetingId = insertResult[0].id;
                console.log(`Attempting to download transcript for meeting: ${meeting.topic} (${meeting.uuid})`);
                
                try {
                  // Method 1: Check for transcript files in recording files array
                  const recordingResponse = await this.makeZoomRequest(
                    `/meetings/${meeting.uuid}/recordings`,
                    accessToken
                  );
                  
                  if (recordingResponse && recordingResponse.recording_files) {
                    // Default to downloading all file types if none specified
                    const allowedFileTypes = fileTypes || ['MP4', 'M4A', 'TRANSCRIPT', 'TIMELINE', 'SUMMARY'];
                    
                    // Process each recording file based on selected types
                    for (const file of recordingResponse.recording_files) {
                      if (allowedFileTypes.includes(file.file_type) && file.status === 'completed') {
                        
                        if (file.file_type === 'TRANSCRIPT' && file.download_url) {
                          console.log(`Downloading transcript file for: ${meeting.topic}`);
                          
                          try {
                            const transcriptFileResponse = await fetch(file.download_url, {
                              headers: { 'Authorization': `Bearer ${accessToken}` }
                            });
                            
                            if (transcriptFileResponse.ok) {
                              const transcriptText = await transcriptFileResponse.text();
                              
                              // Parse and store transcript
                              const parsedTranscript = this.parseTranscript(transcriptText);
                              
                              await db.insert(transcripts).values({
                                meetingId: meetingId,
                                content: parsedTranscript,
                                rawText: transcriptText,
                              });
                              
                              console.log(`✓ Transcript downloaded for: ${meeting.topic}`);
                            }
                          } catch (downloadError) {
                            console.log(`⚠ Failed to download transcript for: ${meeting.topic}`);
                          }
                        } else {
                          // Log other file types that would be downloaded
                          console.log(`📁 Found ${file.file_type} file for: ${meeting.topic}`);
                        }
                      }
                    }
                  }
                } catch (transcriptError: any) {
                  console.log(`⚠ Error checking transcript for: ${meeting.topic} - ${transcriptError.message}`);
                  // Continue with next meeting even if transcript check fails
                }
              }
            }

            allMeetings = allMeetings.concat(response.meetings.map(meeting => ({
              ...meeting,
              hostUser: user
            })));
          }
        } catch (userError) {
          console.error(`Error fetching recordings for user ${user.email}:`, userError);
          // Continue with next user instead of failing completely
        }
      }

      return {
        success: true,
        meetings: allMeetings,
        message: `Successfully synced ${allMeetings.length} recordings from ${accountUsers.length} users`
      };

    } catch (error) {
      console.error('Error syncing all users recordings:', error);
      return {
        success: false,
        meetings: [],
        message: error instanceof Error ? error.message : 'Unknown error occurred'
      };
    }
  }

  async getAccountUsers(userId: number): Promise<{ success: boolean; users: any[]; message: string }> {
    try {
      // Get account ID from environment secrets
      const accountId = process.env.ZOOM_ACCOUNT_ID;
      
      if (!accountId) {
        return { success: false, users: [], message: 'Zoom account ID not configured in Secrets' };
      }

      // Get all users for this account from database
      const accountUsers = await db
        .select()
        .from(zoomAccountUsers)
        .where(eq(zoomAccountUsers.zoomAccountId, accountId));

      return { 
        success: true, 
        users: accountUsers, 
        message: `Found ${accountUsers.length} users in account` 
      };

    } catch (error) {
      console.error('Error getting account users:', error);
      return { 
        success: false, 
        users: [], 
        message: error instanceof Error ? error.message : 'Unknown error occurred' 
      };
    }
  }

  private parseTranscript(rawText: string): any[] {
    try {
      if (rawText.startsWith('WEBVTT')) {
        // Parse VTT format transcript
        const lines = rawText.split('\n');
        const entries: any[] = [];
        let currentEntry: any = null;
        
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i].trim();
          
          // Skip empty lines and WEBVTT header
          if (!line || line === 'WEBVTT') continue;
          
          // Check if line contains timestamp
          if (line.includes(' --> ')) {
            const [start, end] = line.split(' --> ');
            currentEntry = {
              timestamp: start,
              endTime: end,
              speaker: 'Unknown',
              text: ''
            };
            continue;
          }
          
          // Check if line contains speaker and text
          if (currentEntry && line.includes(':')) {
            const colonIndex = line.indexOf(':');
            const speaker = line.substring(0, colonIndex).trim();
            const text = line.substring(colonIndex + 1).trim();
            
            currentEntry.speaker = speaker;
            currentEntry.text = text;
            entries.push(currentEntry);
            currentEntry = null;
          }
        }
        
        return entries;
      } else {
        // Try to parse as simple timestamp format
        const lines = rawText.split('\n');
        return lines
          .filter(line => line.trim() && line.includes(']'))
          .map(line => {
            const match = line.match(/\[([^\]]+)\]\s*([^:]+):\s*(.+)/);
            if (match) {
              return {
                timestamp: match[1],
                speaker: match[2].trim(),
                text: match[3].trim()
              };
            }
            return null;
          })
          .filter(entry => entry !== null);
      }
    } catch (error) {
      console.error('Error parsing transcript:', error);
      return [];
    }
  }

  private mapUserType(type: number): string {
    switch (type) {
      case 1: return 'basic';
      case 2: return 'licensed';
      case 3: return 'on_prem';
      default: return 'unknown';
    }
  }
}

export const zoomAccountService = new ZoomAccountService();