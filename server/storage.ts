import { 
  users, 
  zoomCredentials, 
  meetings, 
  transcripts, 
  analyses,
  type User, 
  type InsertUser,
  type ZoomCredentials,
  type InsertZoomCredentials,
  type Meeting,
  type InsertMeeting,
  type Transcript,
  type InsertTranscript,
  type Analysis,
  type InsertAnalysis
} from "@shared/schema";

export interface IStorage {
  // User methods
  getUser(id: number): Promise<User | undefined>;
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;

  // Zoom credentials methods
  getZoomCredentials(userId: number): Promise<ZoomCredentials | undefined>;
  createZoomCredentials(credentials: InsertZoomCredentials): Promise<ZoomCredentials>;
  updateZoomCredentials(userId: number, credentials: Partial<ZoomCredentials>): Promise<ZoomCredentials | undefined>;

  // Meeting methods
  getMeetings(userId: number): Promise<Meeting[]>;
  getMeetingById(id: number): Promise<Meeting | undefined>;
  getMeetingByZoomId(zoomMeetingId: string): Promise<Meeting | undefined>;
  createMeeting(meeting: InsertMeeting): Promise<Meeting>;
  updateMeeting(id: number, meeting: Partial<Meeting>): Promise<Meeting | undefined>;

  // Transcript methods
  getTranscriptByMeetingId(meetingId: number): Promise<Transcript | undefined>;
  createTranscript(transcript: InsertTranscript): Promise<Transcript>;

  // Analysis methods
  getAnalysisByMeetingId(meetingId: number): Promise<Analysis | undefined>;
  createAnalysis(analysis: InsertAnalysis): Promise<Analysis>;
  getAnalysesByUserId(userId: number): Promise<Analysis[]>;
}

export class MemStorage implements IStorage {
  private users: Map<number, User>;
  private zoomCredentials: Map<number, ZoomCredentials>;
  private meetings: Map<number, Meeting>;
  private transcripts: Map<number, Transcript>;
  private analyses: Map<number, Analysis>;
  private currentUserId: number;
  private currentZoomCredId: number;
  private currentMeetingId: number;
  private currentTranscriptId: number;
  private currentAnalysisId: number;

  constructor() {
    this.users = new Map();
    this.zoomCredentials = new Map();
    this.meetings = new Map();
    this.transcripts = new Map();
    this.analyses = new Map();
    this.currentUserId = 1;
    this.currentZoomCredId = 1;
    this.currentMeetingId = 1;
    this.currentTranscriptId = 1;
    this.currentAnalysisId = 1;
  }

  async getUser(id: number): Promise<User | undefined> {
    return this.users.get(id);
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    return Array.from(this.users.values()).find(
      (user) => user.username === username,
    );
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const id = this.currentUserId++;
    const user: User = { ...insertUser, id };
    this.users.set(id, user);
    return user;
  }

  async getZoomCredentials(userId: number): Promise<ZoomCredentials | undefined> {
    return Array.from(this.zoomCredentials.values()).find(
      (cred) => cred.userId === userId,
    );
  }

  async createZoomCredentials(insertCredentials: InsertZoomCredentials): Promise<ZoomCredentials> {
    const id = this.currentZoomCredId++;
    const credentials: ZoomCredentials = {
      ...insertCredentials,
      id,
      accessToken: null,
      tokenExpiry: null,
      createdAt: new Date(),
    };
    this.zoomCredentials.set(id, credentials);
    return credentials;
  }

  async updateZoomCredentials(userId: number, updates: Partial<ZoomCredentials>): Promise<ZoomCredentials | undefined> {
    const existing = await this.getZoomCredentials(userId);
    if (!existing) return undefined;
    
    const updated: ZoomCredentials = { ...existing, ...updates };
    this.zoomCredentials.set(existing.id, updated);
    return updated;
  }

  async getMeetings(userId: number): Promise<Meeting[]> {
    return Array.from(this.meetings.values())
      .filter((meeting) => meeting.userId === userId)
      .sort((a, b) => b.startTime.getTime() - a.startTime.getTime());
  }

  async getMeetingById(id: number): Promise<Meeting | undefined> {
    return this.meetings.get(id);
  }

  async getMeetingByZoomId(zoomMeetingId: string): Promise<Meeting | undefined> {
    return Array.from(this.meetings.values()).find(
      (meeting) => meeting.zoomMeetingId === zoomMeetingId,
    );
  }

  async createMeeting(insertMeeting: InsertMeeting): Promise<Meeting> {
    const id = this.currentMeetingId++;
    const meeting: Meeting = {
      ...insertMeeting,
      id,
      createdAt: new Date(),
    };
    this.meetings.set(id, meeting);
    return meeting;
  }

  async updateMeeting(id: number, updates: Partial<Meeting>): Promise<Meeting | undefined> {
    const existing = this.meetings.get(id);
    if (!existing) return undefined;
    
    const updated: Meeting = { ...existing, ...updates };
    this.meetings.set(id, updated);
    return updated;
  }

  async getTranscriptByMeetingId(meetingId: number): Promise<Transcript | undefined> {
    return Array.from(this.transcripts.values()).find(
      (transcript) => transcript.meetingId === meetingId,
    );
  }

  async createTranscript(insertTranscript: InsertTranscript): Promise<Transcript> {
    const id = this.currentTranscriptId++;
    const transcript: Transcript = {
      ...insertTranscript,
      id,
      createdAt: new Date(),
    };
    this.transcripts.set(id, transcript);
    return transcript;
  }

  async getAnalysisByMeetingId(meetingId: number): Promise<Analysis | undefined> {
    return Array.from(this.analyses.values()).find(
      (analysis) => analysis.meetingId === meetingId,
    );
  }

  async createAnalysis(insertAnalysis: InsertAnalysis): Promise<Analysis> {
    const id = this.currentAnalysisId++;
    const analysis: Analysis = {
      ...insertAnalysis,
      id,
      createdAt: new Date(),
    };
    this.analyses.set(id, analysis);
    return analysis;
  }

  async getAnalysesByUserId(userId: number): Promise<Analysis[]> {
    const userMeetings = await this.getMeetings(userId);
    const meetingIds = userMeetings.map(m => m.id);
    return Array.from(this.analyses.values())
      .filter((analysis) => meetingIds.includes(analysis.meetingId));
  }
}

export const storage = new MemStorage();
