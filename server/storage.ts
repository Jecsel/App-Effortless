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
    
    // Add sample data for demonstration
    this.initializeSampleData();
  }

  private initializeSampleData() {
    // Sample meetings
    const sampleMeetings = [
      {
        userId: 1,
        zoomMeetingId: "12345678901",
        title: "Sales Call - Acme Corp Discovery",
        startTime: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
        duration: 2700, // 45 minutes
        participants: [
          { name: "John Smith", email: "john@company.com" },
          { name: "Sarah Johnson", email: "sarah@acmecorp.com" },
          { name: "Mike Wilson", email: "mike@acmecorp.com" }
        ],
        status: "completed" as const,
      },
      {
        userId: 1,
        zoomMeetingId: "12345678902",
        title: "Product Demo - TechStart Inc",
        startTime: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000), // 5 days ago
        duration: 3600, // 60 minutes
        participants: [
          { name: "John Smith", email: "john@company.com" },
          { name: "Emily Chen", email: "emily@techstart.com" },
          { name: "David Kim", email: "david@techstart.com" }
        ],
        status: "completed" as const,
      },
      {
        userId: 1,
        zoomMeetingId: "12345678903",
        title: "Follow-up Call - GlobalTech Solutions",
        startTime: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // 1 week ago
        duration: 1800, // 30 minutes
        participants: [
          { name: "John Smith", email: "john@company.com" },
          { name: "Robert Brown", email: "robert@globaltech.com" }
        ],
        status: "completed" as const,
      }
    ];

    // Create sample meetings
    sampleMeetings.forEach(meetingData => {
      const meeting = {
        ...meetingData,
        id: this.currentMeetingId++,
        createdAt: new Date(),
      };
      this.meetings.set(meeting.id, meeting);

      // Create sample transcripts
      const sampleTranscriptContent = this.generateSampleTranscript(meetingData.title, meetingData.participants);
      const transcript = {
        id: this.currentTranscriptId++,
        meetingId: meeting.id,
        content: sampleTranscriptContent,
        rawText: sampleTranscriptContent.map(entry => `[${entry.timestamp}] ${entry.speaker}: ${entry.text}`).join('\n'),
        createdAt: new Date(),
      };
      this.transcripts.set(transcript.id, transcript);

      // Create sample analysis
      const analysis = this.generateSampleAnalysis(sampleTranscriptContent, meetingData.participants);
      const analysisRecord = {
        id: this.currentAnalysisId++,
        meetingId: meeting.id,
        ...analysis,
        createdAt: new Date(),
      };
      this.analyses.set(analysisRecord.id, analysisRecord);
    });
  }

  private generateSampleTranscript(title: string, participants: Array<{name: string, email?: string}>) {
    const salesPerson = participants.find(p => p.email?.includes('@company.com'))?.name || "John Smith";
    const customer = participants.find(p => !p.email?.includes('@company.com'))?.name || "Customer";
    
    return [
      { speaker: salesPerson, text: "Thanks for joining today's call. I'm excited to discuss how our solution can help your business grow.", timestamp: "00:00:30" },
      { speaker: customer, text: "Thank you for setting this up. We're really interested in learning more about your platform.", timestamp: "00:00:45" },
      { speaker: salesPerson, text: "Before we dive in, could you tell me about your current challenges with your existing solution?", timestamp: "00:01:00" },
      { speaker: customer, text: "We're struggling with integration issues and the pricing model doesn't scale well with our growth.", timestamp: "00:01:15" },
      { speaker: salesPerson, text: "I understand those pain points. Many of our customers faced similar challenges before switching to our platform.", timestamp: "00:01:30" },
      { speaker: customer, text: "That's encouraging to hear. What makes your solution different?", timestamp: "00:01:45" },
      { speaker: salesPerson, text: "Our API-first approach means seamless integration, and our pricing scales linearly with your usage. Let me show you a demo.", timestamp: "00:02:00" },
      { speaker: customer, text: "This looks very promising. The interface is much cleaner than what we're using now.", timestamp: "00:05:30" },
      { speaker: salesPerson, text: "What timeline are you looking at for making a decision?", timestamp: "00:08:45" },
      { speaker: customer, text: "We'd like to move forward by the end of next quarter. Can you send over a proposal?", timestamp: "00:09:00" },
      { speaker: salesPerson, text: "Absolutely. I'll prepare a customized proposal based on your requirements and send it over by tomorrow.", timestamp: "00:09:15" },
      { speaker: customer, text: "Perfect. We're excited about the next steps.", timestamp: "00:09:30" }
    ];
  }

  private generateSampleAnalysis(transcript: any[], participants: Array<{name: string, email?: string}>) {
    const customerEntries = transcript.filter(entry => 
      !participants.find(p => p.email?.includes('@company.com'))?.name?.includes(entry.speaker)
    );
    
    const talkTimeRatio = (customerEntries.length / transcript.length) * 100;
    
    return {
      talkTimeRatio: Math.round(talkTimeRatio),
      sentimentScore: 7.8,
      sentimentBreakdown: {
        positive: 65,
        neutral: 30,
        negative: 5
      },
      keywords: [
        { word: "integration", count: 3, relevance: 0.9 },
        { word: "pricing", count: 2, relevance: 0.8 },
        { word: "platform", count: 4, relevance: 0.7 },
        { word: "solution", count: 3, relevance: 0.6 },
        { word: "api", count: 2, relevance: 0.8 }
      ],
      actionItems: [
        { item: "Send customized proposal by tomorrow", priority: "high" as const, context: "Mentioned by John Smith at 00:09:15" },
        { item: "Follow up on integration requirements", priority: "medium" as const, context: "Discussed during demo section" }
      ]
    };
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
