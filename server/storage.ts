import { 
  users, 
  zoomCredentials, 
  meetings, 
  transcripts, 
  analyses,
  salesAnalyses,
  uploadedTranscripts,
  apiKeys,
  apiKeyUsage,
  analysisPrompts,
  analysisPromptHistory,
  analysisSubmissions,
  appConfig,
  ghlContacts,
  webhookLogs,
  type User, 
  type InsertUser,
  type ZoomCredentials,
  type InsertZoomCredentials,
  type Meeting,
  type InsertMeeting,
  type Transcript,
  type InsertTranscript,
  type Analysis,
  type InsertAnalysis,
  type UploadedTranscript,
  type InsertUploadedTranscript,
  type ApiKey,
  type InsertApiKey,
  type ApiKeyUsage,
  type InsertApiKeyUsage,
  type AnalysisPrompt,
  type InsertAnalysisPrompt,
  type AnalysisPromptHistory,
  type InsertAnalysisPromptHistory,
  type AnalysisSubmission,
  type InsertAnalysisSubmission,
  type AppConfig,
  type InsertAppConfig,
  type GhlContact,
  type WebhookLog,
  type InsertWebhookLog
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, sql, ilike, or, lt } from "drizzle-orm";

export interface IStorage {
  // User methods
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  // Zoom credentials methods
  getZoomCredentials(userId: number): Promise<ZoomCredentials | undefined>;
  createZoomCredentials(credentials: InsertZoomCredentials): Promise<ZoomCredentials>;
  updateZoomCredentials(userId: number, credentials: Partial<ZoomCredentials>): Promise<ZoomCredentials | undefined>;
  deleteZoomCredentials(userId: number): Promise<void>;

  // Meeting methods
  getMeetings(userId: number, userRole?: string): Promise<Meeting[]>;
  getMeetingsPaginated(userId: number, userRole: string | undefined, offset: number, limit: number, search?: string): Promise<Meeting[]>;
  getMeetingsCount(userId: number, userRole?: string, search?: string): Promise<number>;
  getMeetingById(id: number): Promise<Meeting | undefined>;
  getMeetingByZoomId(zoomMeetingId: string): Promise<Meeting | undefined>;
  getMeetingByTranscriptId(transcriptId: number): Promise<Meeting | undefined>;
  createMeeting(meeting: InsertMeeting): Promise<Meeting>;
  updateMeeting(id: number, meeting: Partial<Meeting>): Promise<Meeting | undefined>;

  // Transcript methods
  getTranscriptByMeetingId(meetingId: number): Promise<Transcript | undefined>;
  createTranscript(transcript: InsertTranscript): Promise<Transcript>;

  // Analysis methods
  getAnalysisByMeetingId(meetingId: number): Promise<Analysis | undefined>;
  createAnalysis(analysis: InsertAnalysis): Promise<Analysis>;
  getAnalysesByUserId(userId: number): Promise<Analysis[]>;
  
  // Uploaded Transcript methods
  getUploadedTranscriptsByContactId(ghlContactId: number): Promise<UploadedTranscript[]>;
  getUploadedTranscriptById(id: number): Promise<UploadedTranscript | undefined>;
  createUploadedTranscript(transcript: InsertUploadedTranscript): Promise<UploadedTranscript>;
  updateUploadedTranscript(id: number, transcript: Partial<UploadedTranscript>): Promise<UploadedTranscript | undefined>;
  deleteUploadedTranscript(id: number): Promise<void>;
  
  // GHL Contact methods
  getGhlContactById(id: number): Promise<GhlContact | undefined>;
  getGhlContactByEmail(email: string): Promise<GhlContact | undefined>;
  
  // Sales Analysis methods
  getSalesAnalysisByMeetingId(meetingId: number): Promise<any | undefined>;
  createSalesAnalysis(analysis: any): Promise<any>;
  updateSalesAnalysis(meetingId: number, analysis: any): Promise<any>;
  deleteSalesAnalysis(meetingId: number): Promise<void>;
  
  // User list method for health checks
  getUsers(): Promise<User[]>;
  
  // Transcript processing methods
  getMeetingsWithoutTranscripts(userId: number, limit?: number): Promise<Meeting[]>;
  getTranscriptStats(userId: number, userRole?: string): Promise<any>;
  
  // API Key methods
  getApiKeyByHash(keyHash: string): Promise<ApiKey | undefined>;
  getApiKeyById(id: number): Promise<ApiKey | undefined>;
  getApiKeysByUserId(userId: number): Promise<ApiKey[]>;
  createApiKey(apiKey: InsertApiKey): Promise<ApiKey>;
  updateApiKey(id: number, updates: Partial<ApiKey>): Promise<ApiKey | undefined>;
  deleteApiKey(id: number): Promise<void>;
  updateApiKeyUsage(apiKeyId: number): Promise<void>;
  
  // API Key Usage methods
  createApiKeyUsage(usage: InsertApiKeyUsage): Promise<ApiKeyUsage>;
  getApiKeyUsage(apiKeyId: number, limit?: number): Promise<ApiKeyUsage[]>;
  getApiKeyUsageStats(apiKeyId: number): Promise<any>;
  
  // Analysis Prompt methods
  getAnalysisPrompts(): Promise<AnalysisPrompt[]>;
  getAnalysisPromptByKey(promptKey: string): Promise<AnalysisPrompt | undefined>;
  getAnalysisPromptsByCategory(category: string): Promise<AnalysisPrompt[]>;
  createAnalysisPrompt(prompt: InsertAnalysisPrompt): Promise<AnalysisPrompt>;
  updateAnalysisPrompt(id: number, prompt: Partial<AnalysisPrompt>, userId: number): Promise<AnalysisPrompt | undefined>;
  deleteAnalysisPrompt(id: number): Promise<void>;
  
  // Analysis Prompt History methods
  createAnalysisPromptHistory(history: InsertAnalysisPromptHistory): Promise<AnalysisPromptHistory>;
  getAnalysisPromptHistory(promptId: number): Promise<AnalysisPromptHistory[]>;
  revertAnalysisPrompt(promptId: number, versionId: number, userId: number): Promise<AnalysisPrompt | undefined>;
  
  // App Config methods
  getAppConfig(key: string): Promise<AppConfig | undefined>;
  getAllAppConfigs(): Promise<AppConfig[]>;
  getAppConfigsByCategory(category: string): Promise<AppConfig[]>;
  createAppConfig(config: InsertAppConfig): Promise<AppConfig>;
  updateAppConfig(key: string, value: string, userId?: number): Promise<AppConfig | undefined>;
  deleteAppConfig(key: string): Promise<void>;
  
  // Analysis Submission methods
  getAnalysisSubmissions(): Promise<AnalysisSubmission[]>;
  getAnalysisSubmissionById(id: number): Promise<AnalysisSubmission | undefined>;
  getAnalysisSubmissionByMeetingId(meetingId: number): Promise<AnalysisSubmission | undefined>;
  getAnalysisSubmissionsByMeetingId(meetingId: number): Promise<AnalysisSubmission[]>;
  getAnalysisSubmissionsByShareToken(shareToken: string): Promise<AnalysisSubmission[]>;
  createAnalysisSubmission(submission: InsertAnalysisSubmission): Promise<AnalysisSubmission>;
  updateAnalysisSubmission(id: number, submission: Partial<AnalysisSubmission>): Promise<AnalysisSubmission | undefined>;
  deleteAnalysisSubmission(id: number): Promise<void>;
  reorderAnalysisPrompts(category: string, reorderedIds: Array<{id: number, order: number}>): Promise<void>;
  
  // Webhook Log methods
  createWebhookLog(log: InsertWebhookLog): Promise<WebhookLog>;
  updateWebhookLog(id: number, log: Partial<WebhookLog>): Promise<WebhookLog | undefined>;
  getWebhookLogsByMeetingId(meetingId: number): Promise<WebhookLog[]>;
  getWebhookLogById(id: number): Promise<WebhookLog | undefined>;
  getWebhookLogs(limit?: number): Promise<WebhookLog[]>;
  getFailedWebhookLogs(): Promise<WebhookLog[]>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: number): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.username, username));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(insertUser)
      .returning();
    return user;
  }

  async getZoomCredentials(userId: number): Promise<ZoomCredentials | undefined> {
    const [credentials] = await db.select().from(zoomCredentials).where(eq(zoomCredentials.userId, userId));
    return credentials || undefined;
  }

  async createZoomCredentials(insertCredentials: InsertZoomCredentials): Promise<ZoomCredentials> {
    const [credentials] = await db
      .insert(zoomCredentials)
      .values(insertCredentials)
      .returning();
    return credentials;
  }

  async updateZoomCredentials(userId: number, updates: Partial<ZoomCredentials>): Promise<ZoomCredentials | undefined> {
    const [updated] = await db
      .update(zoomCredentials)
      .set(updates)
      .where(eq(zoomCredentials.userId, userId))
      .returning();
    return updated || undefined;
  }

  async deleteZoomCredentials(userId: number): Promise<void> {
    await db
      .delete(zoomCredentials)
      .where(eq(zoomCredentials.userId, userId));
  }

  async getMeetings(userId: number, userRole?: string): Promise<Meeting[]> {
    // If user is a manager or admin, return all meetings across all users
    if (userRole === 'manager' || userRole === 'admin') {
      const allMeetings = await db
        .select()
        .from(meetings)
        .orderBy(desc(meetings.startTime));
      
      return allMeetings;
    }
    
    // Return meetings for specific user
    const userMeetings = await db
      .select()
      .from(meetings)
      .where(eq(meetings.userId, userId))
      .orderBy(desc(meetings.startTime));
    
    return userMeetings;
  }

  async getMeetingsPaginated(userId: number, userRole: string | undefined, offset: number, limit: number, search?: string): Promise<Meeting[]> {
    // Build where conditions based on role and search
    const conditions = [];
    
    // Role-based filtering
    if (userRole !== 'manager' && userRole !== 'admin') {
      conditions.push(eq(meetings.userId, userId));
    }
    
    // Search filtering - search across title field
    if (search) {
      conditions.push(ilike(meetings.title, `%${search}%`));
    }
    
    // Build and execute query based on conditions
    if (conditions.length === 0) {
      // No conditions, return all meetings
      return await db
        .select()
        .from(meetings)
        .orderBy(desc(meetings.startTime))
        .offset(offset)
        .limit(limit);
    } else if (conditions.length === 1) {
      // Single condition
      return await db
        .select()
        .from(meetings)
        .where(conditions[0])
        .orderBy(desc(meetings.startTime))
        .offset(offset)
        .limit(limit);
    } else {
      // Multiple conditions
      return await db
        .select()
        .from(meetings)
        .where(and(...conditions))
        .orderBy(desc(meetings.startTime))
        .offset(offset)
        .limit(limit);
    }
  }

  async getMeetingsCount(userId: number, userRole?: string, search?: string): Promise<number> {
    // Build where conditions based on role and search
    const conditions = [];
    
    // Role-based filtering
    if (userRole !== 'manager' && userRole !== 'admin') {
      conditions.push(eq(meetings.userId, userId));
    }
    
    // Search filtering - search across title field
    if (search) {
      conditions.push(ilike(meetings.title, `%${search}%`));
    }
    
    // Build and execute query based on conditions
    let result;
    if (conditions.length === 0) {
      // No conditions, count all meetings
      [result] = await db
        .select({ count: sql<number>`count(*)` })
        .from(meetings);
    } else if (conditions.length === 1) {
      // Single condition
      [result] = await db
        .select({ count: sql<number>`count(*)` })
        .from(meetings)
        .where(conditions[0]);
    } else {
      // Multiple conditions
      [result] = await db
        .select({ count: sql<number>`count(*)` })
        .from(meetings)
        .where(and(...conditions));
    }
    
    return result.count;
  }

  async getMeetingById(id: number): Promise<Meeting | undefined> {
    const [meeting] = await db.select().from(meetings).where(eq(meetings.id, id));
    return meeting || undefined;
  }

  async getMeetingByZoomId(zoomMeetingId: string): Promise<Meeting | undefined> {
    const [meeting] = await db.select().from(meetings).where(eq(meetings.zoomMeetingId, zoomMeetingId));
    return meeting || undefined;
  }

  async getMeetingByTranscriptId(transcriptId: number): Promise<Meeting | undefined> {
    const [meeting] = await db.select().from(meetings).where(eq(meetings.transcriptId, transcriptId));
    return meeting || undefined;
  }

  async createMeeting(insertMeeting: InsertMeeting): Promise<Meeting> {
    let meeting: Meeting;
    
    // For Zoom meetings, use conflict resolution
    if (insertMeeting.zoomMeetingId) {
      const [createdMeeting] = await db
        .insert(meetings)
        .values([{
          ...insertMeeting,
          participants: insertMeeting.participants as Array<{name: string, email?: string}>
        }])
        .onConflictDoUpdate({
          target: meetings.zoomMeetingId,
          set: {
            title: insertMeeting.title,
            startTime: insertMeeting.startTime,
            duration: insertMeeting.duration,
            participants: insertMeeting.participants as Array<{name: string, email?: string}>,
            status: insertMeeting.status,
          }
        })
        .returning();
      meeting = createdMeeting;
    } else {
      // For manual meetings, just insert without conflict resolution
      const [createdMeeting] = await db
        .insert(meetings)
        .values([{
          ...insertMeeting,
          participants: insertMeeting.participants as Array<{name: string, email?: string}>
        }])
        .returning();
      meeting = createdMeeting;
    }
    
    // Auto-link to GHL contacts based on participants
    this.autoLinkMeetingToGHLContacts(meeting).catch(error => {
      console.error(`[Storage] Failed to auto-link meeting ${meeting.id} to GHL contacts:`, error);
    });
    
    return meeting;
  }

  async updateMeeting(id: number, updates: Partial<Meeting>): Promise<Meeting | undefined> {
    const [updated] = await db
      .update(meetings)
      .set(updates)
      .where(eq(meetings.id, id))
      .returning();
    
    // If participants were updated, try to auto-link again
    if (updated && updates.participants) {
      this.autoLinkMeetingToGHLContacts(updated).catch(error => {
        console.error(`[Storage] Failed to auto-link meeting ${updated.id} to GHL contacts:`, error);
      });
    }
    
    return updated || undefined;
  }

  async getTranscriptByMeetingId(meetingId: number): Promise<Transcript | undefined> {
    const [transcript] = await db.select().from(transcripts).where(eq(transcripts.meetingId, meetingId));
    return transcript || undefined;
  }

  async createTranscript(insertTranscript: InsertTranscript): Promise<Transcript> {
    const [transcript] = await db
      .insert(transcripts)
      .values([{
        ...insertTranscript,
        content: insertTranscript.content as Array<{
          speaker: string;
          text: string;
          timestamp: string;
          duration?: number;
        }>
      }])
      .returning();
    
    // Trigger auto-analysis for all meetings with transcripts
    try {
      const { onTranscriptDownloaded } = await import('./services/autoAnalysisService');
      await onTranscriptDownloaded(
        transcript.meetingId,
        JSON.stringify(transcript.content)
      );
    } catch (error) {
      console.error('Failed to trigger auto-analysis for transcript:', error);
    }
    
    return transcript;
  }

  async getAnalysisByMeetingId(meetingId: number): Promise<Analysis | undefined> {
    const [analysis] = await db.select().from(analyses).where(eq(analyses.meetingId, meetingId));
    return analysis || undefined;
  }

  async getSalesAnalysisByMeetingId(meetingId: number): Promise<any | undefined> {
    const [analysis] = await db.select().from(salesAnalyses).where(eq(salesAnalyses.meetingId, meetingId));
    return analysis || undefined;
  }

  async createAnalysis(insertAnalysis: InsertAnalysis): Promise<Analysis> {
    const [analysis] = await db
      .insert(analyses)
      .values([{
        ...insertAnalysis,
        keywords: insertAnalysis.keywords as Array<{
          word: string;
          count: number;
          relevance: number;
        }>,
        actionItems: insertAnalysis.actionItems as Array<{
          item: string;
          priority: 'high' | 'medium' | 'low';
          context: string;
        }>
      }])
      .returning();
    
    // Trigger TaskSync after analysis creation (runs in background)
    this.triggerTaskSyncAfterAnalysis(analysis.meetingId).catch(error => {
      console.error('[TaskSync] Failed to trigger sync after analysis:', error);
    });
    
    return analysis;
  }

  async getAnalysesByUserId(userId: number): Promise<Analysis[]> {
    return await db
      .select()
      .from(analyses)
      .innerJoin(meetings, eq(analyses.meetingId, meetings.id))
      .where(eq(meetings.userId, userId))
      .then(rows => rows.map(row => row.analyses));
  }

  async createSalesAnalysis(analysis: any): Promise<any> {
    const [created] = await db
      .insert(salesAnalyses)
      .values(analysis)
      .returning();
    
    // Trigger TaskSync after sales analysis creation
    // Note: keyTasks is on meetings table, not salesAnalyses
    if (created) {
      this.triggerTaskSyncAfterAnalysis(created.meetingId).catch(error => {
        console.error('[TaskSync] Failed to trigger sync after sales analysis:', error);
      });
    }
    
    return created;
  }

  async updateSalesAnalysis(meetingId: number, analysis: any): Promise<any> {
    const [updated] = await db
      .update(salesAnalyses)
      .set(analysis)
      .where(eq(salesAnalyses.meetingId, meetingId))
      .returning();
    return updated;
  }

  async deleteSalesAnalysis(meetingId: number): Promise<void> {
    await db.delete(salesAnalyses).where(eq(salesAnalyses.meetingId, meetingId));
  }
  
  // User list method for health checks
  async getUsers(): Promise<User[]> {
    return await db.select().from(users);
  }

  // Transcript processing methods
  async getMeetingsWithoutTranscripts(userId: number, limit: number = 50): Promise<Meeting[]> {
    const user = await this.getUser(userId);
    const isAdmin = user?.role === 'admin' || user?.role === 'manager';
    
    const query = db
      .select()
      .from(meetings)
      .leftJoin(transcripts, eq(meetings.id, transcripts.meetingId))
      .where(
        isAdmin 
          ? sql`${transcripts.id} IS NULL`  // Admin sees all meetings without transcripts
          : and(eq(meetings.userId, userId), sql`${transcripts.id} IS NULL`)  // User sees only their meetings
      )
      .limit(limit);
      
    const result = await query;
    return result.map(row => row.meetings);
  }

  async getTranscriptStats(userId: number, userRole?: string): Promise<any> {
    const isAdmin = userRole === 'admin' || userRole === 'manager';
    
    // Get total meetings count
    const totalMeetingsQuery = db
      .select({ count: sql<number>`count(*)` })
      .from(meetings);
      
    if (!isAdmin) {
      totalMeetingsQuery.where(eq(meetings.userId, userId));
    }
    
    const [totalMeetingsResult] = await totalMeetingsQuery;
    const totalMeetings = totalMeetingsResult.count;
    
    // Get meetings with transcripts count
    const withTranscriptsQuery = db
      .select({ count: sql<number>`count(*)` })
      .from(meetings)
      .innerJoin(transcripts, eq(meetings.id, transcripts.meetingId));
      
    if (!isAdmin) {
      withTranscriptsQuery.where(eq(meetings.userId, userId));
    }
    
    const [withTranscriptsResult] = await withTranscriptsQuery;
    const withTranscripts = withTranscriptsResult.count;
    
    // Get status breakdown
    const statusQuery = db
      .select({
        status: meetings.status,
        count: sql<number>`count(*)`,
        withTranscripts: sql<number>`count(${transcripts.id})`
      })
      .from(meetings)
      .leftJoin(transcripts, eq(meetings.id, transcripts.meetingId))
      .groupBy(meetings.status);
      
    if (!isAdmin) {
      statusQuery.where(eq(meetings.userId, userId));
    }
    
    const statusBreakdown = await statusQuery;
    
    return {
      totalMeetings,
      withTranscripts,
      withoutTranscripts: totalMeetings - withTranscripts,
      percentage: totalMeetings > 0 ? Math.round((withTranscripts / totalMeetings) * 100) : 0,
      statusBreakdown
    };
  }

  // Uploaded Transcript methods
  async getUploadedTranscriptsByContactId(ghlContactId: number): Promise<UploadedTranscript[]> {
    return await db
      .select()
      .from(uploadedTranscripts)
      .where(eq(uploadedTranscripts.ghlContactId, ghlContactId))
      .orderBy(desc(uploadedTranscripts.createdAt));
  }

  async getUploadedTranscriptById(id: number): Promise<UploadedTranscript | undefined> {
    const [transcript] = await db
      .select()
      .from(uploadedTranscripts)
      .where(eq(uploadedTranscripts.id, id));
    return transcript || undefined;
  }

  async createUploadedTranscript(transcript: InsertUploadedTranscript): Promise<UploadedTranscript> {
    const [created] = await db
      .insert(uploadedTranscripts)
      .values(transcript)
      .returning();
    return created;
  }

  async updateUploadedTranscript(id: number, updates: Partial<UploadedTranscript>): Promise<UploadedTranscript | undefined> {
    const [updated] = await db
      .update(uploadedTranscripts)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(uploadedTranscripts.id, id))
      .returning();
    return updated || undefined;
  }

  async deleteUploadedTranscript(id: number): Promise<void> {
    await db.delete(uploadedTranscripts).where(eq(uploadedTranscripts.id, id));
  }
  
  async getGhlContactById(id: number): Promise<GhlContact | undefined> {
    const contact = await db
      .select()
      .from(ghlContacts)
      .where(eq(ghlContacts.id, id))
      .limit(1);
    return contact[0];
  }

  async getGhlContactByEmail(email: string): Promise<GhlContact | undefined> {
    const contact = await db
      .select()
      .from(ghlContacts)
      .where(eq(ghlContacts.email, email))
      .limit(1);
    return contact[0];
  }
  
  /**
   * Auto-link meeting to GHL contacts based on participants and title
   */
  private async autoLinkMeetingToGHLContacts(meeting: Meeting): Promise<void> {
    try {
      // Skip if already matched
      if (meeting.ghlContactId) {
        console.log(`[Storage] Meeting ${meeting.id} already linked to GHL contact ${meeting.ghlContactId}`);
        return;
      }
      
      // Use the GHL matching service
      const { GHLMatchingService } = await import('./services/ghlMatchingService');
      const matchingService = new GHLMatchingService();
      
      console.log(`[Storage] Attempting to match meeting ${meeting.id} to GHL contact...`);
      const matchResult = await matchingService.matchMeetingToContact(meeting.id);
      
      if (matchResult.ghlContactId) {
        // Update the meeting with the matched contact ID
        await db
          .update(meetings)
          .set({ ghlContactId: matchResult.ghlContactId })
          .where(eq(meetings.id, meeting.id));
        
        console.log(`[Storage] Successfully linked meeting ${meeting.id} to GHL contact ${matchResult.ghlContactId} (confidence: ${matchResult.confidence}%, method: ${matchResult.matchMethod})`);
      } else {
        console.log(`[Storage] No GHL contact match found for meeting ${meeting.id}`);
      }
    } catch (error) {
      console.error(`[Storage] Error auto-linking meeting ${meeting.id}:`, error);
    }
  }

  // API Key methods
  async getApiKeyByHash(keyHash: string): Promise<ApiKey | undefined> {
    const [apiKey] = await db.select().from(apiKeys).where(eq(apiKeys.key_hash, keyHash));
    return apiKey || undefined;
  }

  async getApiKeyById(id: number): Promise<ApiKey | undefined> {
    const [apiKey] = await db.select().from(apiKeys).where(eq(apiKeys.id, id));
    return apiKey || undefined;
  }

  async getApiKeysByUserId(userId: number): Promise<ApiKey[]> {
    return await db.select().from(apiKeys).where(eq(apiKeys.created_by, userId)).orderBy(desc(apiKeys.created_at));
  }

  async createApiKey(insertApiKey: InsertApiKey): Promise<ApiKey> {
    // Generate the API key and hash
    const { generateApiKey, hashApiKey } = await import('./apiKeyAuth');
    const fullKey = generateApiKey();
    const keyHash = hashApiKey(fullKey);
    const keyPrefix = fullKey.substring(0, 15); // eva_live_ + first 6 chars
    
    const [apiKey] = await db
      .insert(apiKeys)
      .values({
        name: insertApiKey.name,
        permissions: (insertApiKey.permissions || []) as string[],
        created_by: insertApiKey.created_by,
        is_active: insertApiKey.is_active ?? true,
        expires_at: insertApiKey.expires_at,
        description: insertApiKey.description,
        ip_whitelist: insertApiKey.ip_whitelist as string[] | undefined,
        rate_limit: insertApiKey.rate_limit,
        key_hash: keyHash,
        key_prefix: keyPrefix
      })
      .returning();
    
    // Return the API key with the full key (only time it's exposed)
    return { ...apiKey, full_key: fullKey } as ApiKey & { full_key: string };
  }

  async updateApiKey(id: number, updates: Partial<ApiKey>): Promise<ApiKey | undefined> {
    const [updated] = await db
      .update(apiKeys)
      .set({ ...updates, updated_at: new Date() })
      .where(eq(apiKeys.id, id))
      .returning();
    return updated || undefined;
  }

  async deleteApiKey(id: number): Promise<void> {
    await db.delete(apiKeys).where(eq(apiKeys.id, id));
  }

  async updateApiKeyUsage(apiKeyId: number): Promise<void> {
    await db
      .update(apiKeys)
      .set({ 
        last_used_at: new Date(),
        request_count: sql`${apiKeys.request_count} + 1`,
        updated_at: new Date()
      })
      .where(eq(apiKeys.id, apiKeyId));
  }

  // API Key Usage methods
  async createApiKeyUsage(insertUsage: InsertApiKeyUsage): Promise<ApiKeyUsage> {
    const [usage] = await db
      .insert(apiKeyUsage)
      .values([insertUsage])
      .returning();
    return usage;
  }

  async getApiKeyUsage(apiKeyId: number, limit: number = 100): Promise<ApiKeyUsage[]> {
    return await db
      .select()
      .from(apiKeyUsage)
      .where(eq(apiKeyUsage.api_key_id, apiKeyId))
      .orderBy(desc(apiKeyUsage.created_at))
      .limit(limit);
  }

  async getApiKeyUsageStats(apiKeyId: number): Promise<any> {
    const stats = await db
      .select({
        totalRequests: sql<number>`count(*)`,
        successfulRequests: sql<number>`count(*) filter (where ${apiKeyUsage.response_status} >= 200 and ${apiKeyUsage.response_status} < 400)`,
        errorRequests: sql<number>`count(*) filter (where ${apiKeyUsage.response_status} >= 400)`,
        avgResponseTime: sql<number>`avg(${apiKeyUsage.response_time})`,
        lastUsed: sql<Date>`max(${apiKeyUsage.created_at})`
      })
      .from(apiKeyUsage)
      .where(eq(apiKeyUsage.api_key_id, apiKeyId));

    return stats[0] || {
      totalRequests: 0,
      successfulRequests: 0,
      errorRequests: 0,
      avgResponseTime: 0,
      lastUsed: null
    };
  }

  // Analysis Prompt methods
  async getAnalysisPrompts(): Promise<AnalysisPrompt[]> {
    return await db
      .select()
      .from(analysisPrompts)
      .where(eq(analysisPrompts.isActive, true))
      .orderBy(analysisPrompts.category, analysisPrompts.promptKey);
  }

  async getAnalysisPromptByKey(promptKey: string): Promise<AnalysisPrompt | undefined> {
    const [prompt] = await db
      .select()
      .from(analysisPrompts)
      .where(and(
        eq(analysisPrompts.promptKey, promptKey),
        eq(analysisPrompts.isActive, true)
      ));
    return prompt || undefined;
  }

  async getAnalysisPromptsByCategory(category: string): Promise<AnalysisPrompt[]> {
    return await db
      .select()
      .from(analysisPrompts)
      .where(and(
        eq(analysisPrompts.category, category),
        eq(analysisPrompts.isActive, true)
      ))
      .orderBy(analysisPrompts.promptKey);
  }

  async createAnalysisPrompt(insertPrompt: InsertAnalysisPrompt): Promise<AnalysisPrompt> {
    const [prompt] = await db
      .insert(analysisPrompts)
      .values([{
        ...insertPrompt,
        variables: insertPrompt.variables as string[] | undefined,
        fieldConfig: insertPrompt.fieldConfig ? {
          step: insertPrompt.fieldConfig.step,
          fieldName: insertPrompt.fieldConfig.fieldName,
          label: insertPrompt.fieldConfig.label,
          type: insertPrompt.fieldConfig.type as 'text' | 'email' | 'tel' | 'date' | 'url' | 'textarea' | 'select' | 'list' | 'allocation' | 'impact' | 'multiSelect' | 'impactScores',
          placeholder: insertPrompt.fieldConfig.placeholder as string | undefined,
          helper: insertPrompt.fieldConfig.helper as string | undefined,
          options: insertPrompt.fieldConfig.options as string[] | undefined,
          validation: insertPrompt.fieldConfig.validation as {
            required?: boolean;
            minLength?: number;
            maxLength?: number;
            pattern?: string;
          } | undefined
        } : undefined
      }])
      .returning();
    return prompt;
  }

  async updateAnalysisPrompt(id: number, updates: Partial<AnalysisPrompt>, userId: number): Promise<AnalysisPrompt | undefined> {
    // First get the current prompt to save to history
    const [currentPrompt] = await db
      .select()
      .from(analysisPrompts)
      .where(eq(analysisPrompts.id, id));
    
    if (!currentPrompt) {
      return undefined;
    }

    // Save current version to history
    await this.createAnalysisPromptHistory({
      promptId: id,
      promptKey: currentPrompt.promptKey,
      category: currentPrompt.category,
      fieldName: currentPrompt.fieldName,
      description: currentPrompt.description,
      subtitle: currentPrompt.subtitle,
      promptQuestion: currentPrompt.promptQuestion,
      promptTemplate: currentPrompt.promptTemplate,
      variables: currentPrompt.variables,
      examples: currentPrompt.examples,
      fieldConfig: currentPrompt.fieldConfig || null,
      version: currentPrompt.version || 1,
      createdBy: userId
    });

    // Update the prompt with new version
    // Note: Drizzle ORM automatically handles the camelCase to snake_case mapping
    // for column names when using the schema definition
    
    // Build update data, handling null/empty fields specially
    const updateData: any = {
      ...updates,
      version: (currentPrompt.version || 0) + 1,
      updatedAt: new Date(),
      updatedBy: userId
    };
    
    // Apply type casting to fieldConfig if it exists in updates
    if (updates.fieldConfig && updateData.fieldConfig) {
      updateData.fieldConfig = {
        step: updates.fieldConfig.step,
        fieldName: updates.fieldConfig.fieldName,
        label: updates.fieldConfig.label,
        type: updates.fieldConfig.type as 'text' | 'email' | 'tel' | 'date' | 'url' | 'textarea' | 'select' | 'list' | 'allocation' | 'impact' | 'multiSelect' | 'impactScores',
        placeholder: updates.fieldConfig.placeholder as string | undefined,
        helper: updates.fieldConfig.helper as string | undefined,
        options: updates.fieldConfig.options as Array<{value: string; label: string}> | undefined,
        validation: updates.fieldConfig.validation as {
          required?: boolean;
          minLength?: number;
          maxLength?: number;
          pattern?: string;
        } | undefined
      };
    }
    
    // Remove fieldConfig from update if it's null to preserve existing value
    if (updateData.fieldConfig === null) {
      delete updateData.fieldConfig;
    }
    
    // Remove promptQuestion from update if it's empty string to preserve existing value
    if (updateData.promptQuestion === '') {
      delete updateData.promptQuestion;
    }
    
    // Apply type casting for variables if present
    if (updateData.variables) {
      updateData.variables = updateData.variables as string[] | undefined;
    }
    
    const [updatedPrompt] = await db
      .update(analysisPrompts)
      .set(updateData)
      .where(eq(analysisPrompts.id, id))
      .returning();
    
    return updatedPrompt || undefined;
  }

  async deleteAnalysisPrompt(id: number): Promise<void> {
    await db
      .update(analysisPrompts)
      .set({ isActive: false })
      .where(eq(analysisPrompts.id, id));
  }

  async reorderAnalysisPrompts(category: string, reorderedIds: { id: number; order: number }[]): Promise<void> {
    // Update field order for each prompt in the category
    await db.transaction(async (tx) => {
      for (const item of reorderedIds) {
        await tx
          .update(analysisPrompts)
          .set({ fieldOrder: item.order })
          .where(eq(analysisPrompts.id, item.id));
      }
    });
  }

  async createAnalysisPromptHistory(insertHistory: InsertAnalysisPromptHistory): Promise<AnalysisPromptHistory> {
    const [history] = await db
      .insert(analysisPromptHistory)
      .values([{
        ...insertHistory,
        variables: insertHistory.variables as string[] | undefined,
        fieldConfig: insertHistory.fieldConfig ? {
          step: insertHistory.fieldConfig.step,
          fieldName: insertHistory.fieldConfig.fieldName,
          label: insertHistory.fieldConfig.label,
          type: insertHistory.fieldConfig.type as 'text' | 'email' | 'tel' | 'date' | 'url' | 'textarea' | 'select' | 'list' | 'allocation' | 'impact' | 'multiSelect' | 'impactScores',
          placeholder: insertHistory.fieldConfig.placeholder as string | undefined,
          helper: insertHistory.fieldConfig.helper as string | undefined,
          options: insertHistory.fieldConfig.options as string[] | undefined,
          validation: insertHistory.fieldConfig.validation as {
            required?: boolean;
            minLength?: number;
            maxLength?: number;
            pattern?: string;
          } | undefined
        } : undefined
      }])
      .returning();
    return history;
  }

  async getAnalysisPromptHistory(promptId: number): Promise<AnalysisPromptHistory[]> {
    return await db
      .select()
      .from(analysisPromptHistory)
      .where(eq(analysisPromptHistory.promptId, promptId))
      .orderBy(desc(analysisPromptHistory.version));
  }

  async revertAnalysisPrompt(promptId: number, versionId: number, userId: number): Promise<AnalysisPrompt | undefined> {
    // First get the current prompt to save to history before rollback
    const [currentPrompt] = await db
      .select()
      .from(analysisPrompts)
      .where(eq(analysisPrompts.id, promptId));
    
    if (!currentPrompt) {
      return undefined;
    }

    // Get the historical version to revert to
    const [historicalVersion] = await db
      .select()
      .from(analysisPromptHistory)
      .where(and(
        eq(analysisPromptHistory.promptId, promptId),
        eq(analysisPromptHistory.id, versionId)
      ));
    
    if (!historicalVersion) {
      return undefined;
    }

    // Save current version to history before reverting (preserves audit trail)
    await this.createAnalysisPromptHistory({
      promptId: promptId,
      promptKey: currentPrompt.promptKey,
      category: currentPrompt.category,
      fieldName: currentPrompt.fieldName,
      description: currentPrompt.description,
      subtitle: currentPrompt.subtitle,
      promptQuestion: currentPrompt.promptQuestion,
      promptTemplate: currentPrompt.promptTemplate,
      variables: currentPrompt.variables,
      examples: currentPrompt.examples,
      fieldConfig: currentPrompt.fieldConfig,
      version: currentPrompt.version || 1,
      createdBy: userId
    });

    // Update the prompt with historical values
    const [revertedPrompt] = await db
      .update(analysisPrompts)
      .set({
        promptTemplate: historicalVersion.promptTemplate,
        variables: historicalVersion.variables,
        examples: historicalVersion.examples,
        description: historicalVersion.description,
        subtitle: historicalVersion.subtitle,
        promptQuestion: historicalVersion.promptQuestion,
        fieldConfig: historicalVersion.fieldConfig,
        version: (currentPrompt.version || 0) + 1, // Increment version for the rollback
        updatedAt: new Date()
      })
      .where(eq(analysisPrompts.id, promptId))
      .returning();
    
    return revertedPrompt || undefined;
  }

  // App Config methods
  async getAppConfig(key: string): Promise<AppConfig | undefined> {
    const [config] = await db.select().from(appConfig).where(eq(appConfig.key, key));
    return config || undefined;
  }
  
  async getAllAppConfigs(): Promise<AppConfig[]> {
    return db.select().from(appConfig).orderBy(appConfig.category, appConfig.key);
  }
  
  async getAppConfigsByCategory(category: string): Promise<AppConfig[]> {
    return db.select().from(appConfig).where(eq(appConfig.category, category)).orderBy(appConfig.key);
  }
  
  async createAppConfig(config: InsertAppConfig): Promise<AppConfig> {
    const [newConfig] = await db.insert(appConfig).values(config).returning();
    return newConfig;
  }
  
  async updateAppConfig(key: string, value: string, userId?: number): Promise<AppConfig | undefined> {
    const [updated] = await db.update(appConfig)
      .set({ 
        value, 
        lastModifiedBy: userId,
        updatedAt: new Date() 
      })
      .where(eq(appConfig.key, key))
      .returning();
    return updated || undefined;
  }
  
  async deleteAppConfig(key: string): Promise<void> {
    await db.delete(appConfig).where(eq(appConfig.key, key));
  }
  
  // Analysis Submission methods
  async getAnalysisSubmissions(): Promise<AnalysisSubmission[]> {
    return await db.select().from(analysisSubmissions).orderBy(desc(analysisSubmissions.createdAt));
  }
  
  async getAnalysisSubmissionById(id: number): Promise<AnalysisSubmission | undefined> {
    const [submission] = await db.select().from(analysisSubmissions).where(eq(analysisSubmissions.id, id));
    return submission || undefined;
  }
  
  async getAnalysisSubmissionByMeetingId(meetingId: number): Promise<AnalysisSubmission | undefined> {
    const results = await db
      .select()
      .from(analysisSubmissions)
      .where(eq(analysisSubmissions.meetingId, meetingId))
      .orderBy(desc(analysisSubmissions.createdAt))
      .limit(1);
    return results[0] || undefined;
  }

  async getAnalysisSubmissionsByMeetingId(meetingId: number): Promise<AnalysisSubmission[]> {
    return await db.select().from(analysisSubmissions).where(eq(analysisSubmissions.meetingId, meetingId));
  }
  
  async getAnalysisSubmissionsByShareToken(shareToken: string): Promise<AnalysisSubmission[]> {
    return await db.select().from(analysisSubmissions).where(eq(analysisSubmissions.shareToken, shareToken));
  }
  
  async createAnalysisSubmission(submission: InsertAnalysisSubmission): Promise<AnalysisSubmission> {
    const [newSubmission] = await db.insert(analysisSubmissions).values(submission).returning();
    return newSubmission;
  }
  
  async updateAnalysisSubmission(id: number, submission: Partial<AnalysisSubmission>): Promise<AnalysisSubmission | undefined> {
    const [updated] = await db.update(analysisSubmissions)
      .set({
        ...submission,
        updatedAt: new Date()
      })
      .where(eq(analysisSubmissions.id, id))
      .returning();
    return updated || undefined;
  }
  
  async deleteAnalysisSubmission(id: number): Promise<void> {
    await db.delete(analysisSubmissions).where(eq(analysisSubmissions.id, id));
  }
  
  // Webhook Log methods
  async createWebhookLog(log: InsertWebhookLog): Promise<WebhookLog> {
    const [webhookLog] = await db
      .insert(webhookLogs)
      .values(log)
      .returning();
    return webhookLog;
  }
  
  async updateWebhookLog(id: number, log: Partial<WebhookLog>): Promise<WebhookLog | undefined> {
    const [updated] = await db
      .update(webhookLogs)
      .set(log)
      .where(eq(webhookLogs.id, id))
      .returning();
    return updated || undefined;
  }
  
  async getWebhookLogsByMeetingId(meetingId: number): Promise<WebhookLog[]> {
    return await db
      .select()
      .from(webhookLogs)
      .where(eq(webhookLogs.meetingId, meetingId))
      .orderBy(desc(webhookLogs.createdAt));
  }
  
  async getWebhookLogById(id: number): Promise<WebhookLog | undefined> {
    const [log] = await db
      .select()
      .from(webhookLogs)
      .where(eq(webhookLogs.id, id));
    return log || undefined;
  }
  
  async getWebhookLogs(limit: number = 100): Promise<WebhookLog[]> {
    return await db
      .select()
      .from(webhookLogs)
      .orderBy(desc(webhookLogs.createdAt))
      .limit(limit);
  }
  
  async getFailedWebhookLogs(): Promise<WebhookLog[]> {
    return await db
      .select()
      .from(webhookLogs)
      .where(
        and(
          or(
            eq(webhookLogs.status, 'failed'),
            eq(webhookLogs.status, 'retrying')
          ),
          lt(webhookLogs.retryCount, 5) // Only get logs that haven't exceeded max retries
        )
      )
      .orderBy(desc(webhookLogs.createdAt));
  }

  // Trigger TaskSync after analysis creation
  private async triggerTaskSyncAfterAnalysis(meetingId: number): Promise<void> {
    try {
      console.log(`[TaskSync] Triggering automatic sync for meeting ${meetingId}`);
      
      // Get the meeting to find the user
      const meeting = await this.getMeetingById(meetingId);
      if (!meeting) {
        console.log(`[TaskSync] Meeting ${meetingId} not found, skipping sync`);
        return;
      }
      
      // Import the sync scheduler and trigger TaskSync sync
      const { globalSyncScheduler } = await import('./services/syncScheduler');
      
      // Execute TaskSync sync in the background (auto trigger)
      globalSyncScheduler.executeSync(meeting.userId, 'tasksync', 'auto')
        .then(result => {
          if (result.success) {
            console.log(`[TaskSync] Auto-sync completed for meeting ${meetingId}: ${result.itemsAdded} tasks synced`);
          } else {
            console.error(`[TaskSync] Auto-sync failed for meeting ${meetingId}:`, result.errorMessage);
          }
        })
        .catch(error => {
          console.error(`[TaskSync] Auto-sync error for meeting ${meetingId}:`, error);
        });
      
    } catch (error) {
      console.error(`[TaskSync] Failed to trigger auto-sync for meeting ${meetingId}:`, error);
    }
  }
}

export const storage = new DatabaseStorage();
