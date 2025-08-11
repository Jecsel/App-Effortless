import { 
  users, 
  zoomCredentials, 
  meetings, 
  transcripts, 
  analyses,
  salesAnalyses,
  uploadedTranscripts,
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
  type InsertUploadedTranscript
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, sql } from "drizzle-orm";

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
  getMeetings(userId: number, userRole?: string, options?: { page?: number, limit?: number }): Promise<{ meetings: Meeting[], total: number, page: number, totalPages: number }>;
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
  
  // Sales Analysis methods
  getSalesAnalysisByMeetingId(meetingId: number): Promise<any | undefined>;
  createSalesAnalysis(analysis: any): Promise<any>;
  updateSalesAnalysis(meetingId: number, analysis: any): Promise<any>;
  deleteSalesAnalysis(meetingId: number): Promise<void>;
  
  // User list method for health checks
  getUsers(): Promise<User[]>;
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

  async getMeetings(userId: number, userRole?: string, options?: { page?: number, limit?: number }): Promise<{ meetings: Meeting[], total: number, page: number, totalPages: number }> {
    const page = options?.page || 1;
    const limit = options?.limit || 30; // Default 30 meetings per page
    const offset = (page - 1) * limit;
    
    // Get total count first
    let totalCount: number;
    if (userRole === 'manager') {
      const countResult = await db.select({ count: sql<number>`count(*)` })
        .from(meetings);
      totalCount = Number(countResult[0].count);
    } else {
      const countResult = await db.select({ count: sql<number>`count(*)` })
        .from(meetings)
        .where(eq(meetings.userId, userId));
      totalCount = Number(countResult[0].count);
    }
    
    // If user is a manager, return all meetings across all users with pagination
    if (userRole === 'manager') {
      const allMeetings = await db
        .select()
        .from(meetings)
        .orderBy(desc(meetings.startTime))
        .limit(limit)
        .offset(offset);
      
      return {
        meetings: allMeetings,
        total: totalCount,
        page,
        totalPages: Math.ceil(totalCount / limit)
      };
    }
    
    // Return meetings for specific user with pagination
    const userMeetings = await db
      .select()
      .from(meetings)
      .where(eq(meetings.userId, userId))
      .orderBy(desc(meetings.startTime))
      .limit(limit)
      .offset(offset);
    
    return {
      meetings: userMeetings,
      total: totalCount,
      page,
      totalPages: Math.ceil(totalCount / limit)
    };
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
    // For Zoom meetings, use conflict resolution
    if (insertMeeting.zoomMeetingId) {
      const [meeting] = await db
        .insert(meetings)
        .values([insertMeeting])
        .onConflictDoUpdate({
          target: meetings.zoomMeetingId,
          set: {
            title: insertMeeting.title,
            startTime: insertMeeting.startTime,
            duration: insertMeeting.duration,
            participants: insertMeeting.participants,
            status: insertMeeting.status,
          }
        })
        .returning();
      return meeting;
    }
    
    // For manual meetings, just insert without conflict resolution
    const [meeting] = await db
      .insert(meetings)
      .values([insertMeeting])
      .returning();
    return meeting;
  }

  async updateMeeting(id: number, updates: Partial<Meeting>): Promise<Meeting | undefined> {
    const [updated] = await db
      .update(meetings)
      .set(updates)
      .where(eq(meetings.id, id))
      .returning();
    return updated || undefined;
  }

  async getTranscriptByMeetingId(meetingId: number): Promise<Transcript | undefined> {
    const [transcript] = await db.select().from(transcripts).where(eq(transcripts.meetingId, meetingId));
    return transcript || undefined;
  }

  async createTranscript(insertTranscript: InsertTranscript): Promise<Transcript> {
    const [transcript] = await db
      .insert(transcripts)
      .values([insertTranscript])
      .returning();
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
      .values([insertAnalysis])
      .returning();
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
      .values([analysis])
      .returning();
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
}

export const storage = new DatabaseStorage();
